from http.client import HTTPConnection
from pathlib import Path
import subprocess
import sys
import os

from app import launch

os.chdir(Path(__file__).parent)
conn = HTTPConnection("127.0.0.1",8765,timeout=4)
try:
    conn.request("GET","/")
    response=conn.getresponse()
    if response.status==200 and response.read(8192)==Path('dist/index.html').read_bytes():
        launch('http://127.0.0.1:8765/')
    else:
        sys.exit("Another application is using port 8765.")
except ConnectionRefusedError:
    sys.exit(subprocess.call([sys.executable,'app.py']))
finally:
    conn.close()
