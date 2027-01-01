"""Python 浏览器测试的当前版本单一源：从 version.json 派生，发版只改一处。"""
import json
from pathlib import Path

R = json.loads((Path(__file__).resolve().parents[1] / 'version.json').read_text(encoding='utf-8'))
WEB = R['webVersion']
NAME = R['versionName']
TAG = 'V' + NAME
CODE = R['androidVersionCode']
MIN_CODE = R['minNativeVersionCode']
DATE = R['releaseDate']
