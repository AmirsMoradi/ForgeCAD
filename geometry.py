import ctypes as c
import os
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRepPrimAPI import BRepPrimAPI_MakeCylinder
from OCP.GProp import GProp_GProps
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer
from OCP.StlAPI import StlAPI_Writer
from OCP.TopAbs import TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer

FIELDS = ('outer','plate','hub','rise','bore','pitch','hole','count')
ERRORS = [
    '', 'ابعاد باید از ۱ تا ۶۰۰ میلی‌متر باشند.',
    'تعداد سوراخ‌ها باید عدد صحیح بین ۳ و ۲۴ باشد.',
    'قطر توپی باید حداقل ۲ میلی‌متر بیشتر از قطر داخلی باشد.',
    'دایرهٔ پیچ‌ها را بزرگ‌تر کن تا سوراخ‌ها از توپی یک میلی‌متر فاصله بگیرند.',
    'قطر خارجی را بیشتر کن تا لبهٔ سوراخ تا محیط قطعه یک میلی‌متر فاصله داشته باشد.',
    'فاصلهٔ سوراخ‌ها کم است. تعداد یا قطر سوراخ‌ها را کاهش بده.'
]
native = c.CDLL(os.environ.get('FORGECAD_LAYOUT') or str(Path(__file__).with_name('layout.dll').resolve()))
native.layout.argtypes = [c.POINTER(c.c_double)]*3
native.layout.restype = c.c_int


def parameters(data):
    if (type(data) is not dict or set(data) != set(FIELDS) or
            any(type(v) not in (int,float) or not 0 < v <= 600 for v in data.values())):
        raise ValueError('همهٔ مقادیر را با عدد مثبت و حداکثر ۶۰۰ وارد کن.')
    return tuple(float(data[k]) for k in FIELDS)


def cylinder(diameter, height, z=0, x=0, y=0):
    axis = gp_Ax2(gp_Pnt(x,y,z), gp_Dir(0,0,1))
    return BRepPrimAPI_MakeCylinder(axis, diameter/2, height).Shape()


def volume_of(shape):
    solids = TopExp_Explorer(shape, TopAbs_SOLID)
    if not solids.More() or not BRepCheck_Analyzer(shape).IsValid():
        raise RuntimeError('Invalid solid')
    solids.Next()
    if solids.More():
        raise RuntimeError('Multiple solids')
    props = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, props)
    return props.Mass()


@lru_cache(maxsize=6)
def build(p):
    start = perf_counter()
    outer,plate,hub,rise,bore,pitch,hole,count = p
    xy, expected = (c.c_double*48)(), c.c_double()
    error = native.layout((c.c_double*8)(*p), xy, c.byref(expected))
    if error:
        raise ValueError(ERRORS[error])
    part = BRepAlgoAPI_Fuse(cylinder(outer,plate), cylinder(hub,rise,plate)).Shape()
    part = BRepAlgoAPI_Cut(part, cylinder(bore,plate+rise+2,-1)).Shape()
    for i in range(int(count)):
        tool = cylinder(hole,plate+2,-1,xy[2*i],xy[2*i+1])
        part = BRepAlgoAPI_Cut(part,tool).Shape()
    volume = volume_of(part)
    if abs(volume-expected.value) > 1e-7*expected.value:
        raise RuntimeError('Volume mismatch')
    with TemporaryDirectory() as folder:
        step, stl = [Path(folder)/('part.'+ext) for ext in ('step','stl')]
        writer = STEPControl_Writer()
        if (writer.Transfer(part,STEPControl_AsIs) != IFSelect_RetDone or
                writer.Write(str(step)) != IFSelect_RetDone):
            raise RuntimeError('STEP failed')
        mesh = BRepMesh_IncrementalMesh(part, 0.035, False, 0.12, False)
        out = StlAPI_Writer()
        out.ASCIIMode = False
        if not mesh.IsDone() or not out.Write(part,str(stl)):
            raise RuntimeError('STL failed')
        return dict(step=step.read_bytes(), stl=stl.read_bytes(),
                    volume=volume, ms=round((perf_counter()-start)*1000))
