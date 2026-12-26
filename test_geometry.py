from collections import Counter
import struct
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from OCP.STEPControl import STEPControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from geometry import build, volume_of, parameters, FIELDS


class TestGeometry(unittest.TestCase):
    def test_roundtrip(self):
        for p in [(160,14,80,20,50,120,12,8), (95,10,45,12,26,70,9,4),
                  (260,26,144,45,96,208,22,12),(180,14,80,20,50,120,12,8)]:
            with self.subTest(p=p), TemporaryDirectory() as folder:
                data=build(p)
                name=Path(folder)/'read.step'
                name.write_bytes(data['step'])
                reader=STEPControl_Reader()
                self.assertEqual(reader.ReadFile(str(name)),IFSelect_RetDone)
                self.assertTrue(reader.TransferRoots())
                self.assertAlmostEqual(volume_of(reader.OneShape()),data['volume'],delta=1e-4)
                stl=data['stl']
                triangles=struct.unpack_from('<I',stl,80)[0]
                self.assertGreater(triangles,100)
                self.assertEqual(len(stl),84+triangles*50)
                edges=Counter()
                for tri in struct.iter_unpack('<12fH',stl[84:]):
                    a,b,c=[tuple(round(u,5) for u in tri[i:i+3]) for i in (3,6,9)]
                    self.assertEqual(len(set((a,b,c))),3)
                    edges.update([(a,b),(b,c),(c,a)])
                self.assertTrue(all(v==1 and edges[b,a]==1 for (a,b),v in edges.items()))
                vertices={a for a,b in edges}
                self.assertEqual(len(vertices)-len(edges)//2+triangles,-2*p[-1])
                print('passed',p,triangles,'facets', data['ms'],'ms')

    def test_reject(self):
        default=dict(zip(FIELDS,(160,14,80,20,50,120,12,8)))
        for key,value in [('count',2),('count',3.5),('count',25),('count',True),('pitch',90),
                          ('outer',130),('bore',79),('plate',0),('rise',float('nan')),('hole','12')]:
            with self.assertRaises(ValueError):
                build(parameters({**default,key:value}))
        with self.assertRaises(ValueError):
            build((160,14,80,20,50,120,19,24))


if __name__=='__main__':
    unittest.main()
