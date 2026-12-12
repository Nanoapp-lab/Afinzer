"""Reproducible ZIP packages for reviewer submission, not signed store releases."""
import json, pathlib, zipfile, zlib, struct
root=pathlib.Path(__file__).resolve().parents[1]
src=root/'connectors/music-store'
out=root/'music-store-build'
out.mkdir(exist_ok=True)
# Use rasterized official two-balloon brand artwork from the existing PWA build.
icon=(root/'dist/assets/pwa-icon-192.png').read_bytes()
# PNG from existing build is 192x192; create sizes from the same SVG via ICO entries.
ico=(root/'dist/assets/afinzer-desktop.ico').read_bytes()
icons={}
for i in range(struct.unpack_from('<H',ico,4)[0]):
    pos=6+16*i
    w=ico[pos] or 256
    size,offset=struct.unpack_from('<II',ico,pos+8)
    if w in (16,32,128): icons[f'icons/icon-{w}.png']=ico[offset:offset+size]
assert len(icons)==3
base=json.loads((src/'manifest.json').read_text(encoding='utf-8'))
for browser in ('chrome','edge','firefox'):
    manifest=dict(base)
    if browser=='firefox':
        manifest.pop('minimum_chrome_version',None)
        manifest['background']={'scripts':['background.mjs'],'type':'module'}
        manifest['browser_specific_settings']={'gecko':{'id':'music@afinzer.com.br','strict_min_version':'140.0','data_collection_permissions':{'required':['none'],'optional':['websiteActivity','websiteContent']}}}
    target=out/f'AfinzerMusic-{browser}-0.2.0.zip'
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
        for name in ('background.mjs','reader.mjs','bridge.js','popup.html','popup.mjs'):
            z.write(src/name,name)
        for name,data in icons.items(): z.writestr(name,data)
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        assert len(z.namelist())==9
        assert json.loads(z.read('manifest.json'))['version']=='0.2.0'
        assert all(z.read(name).startswith(b'\x89PNG\r\n\x1a\n') for name in icons)
    print(target.name, target.stat().st_size, 'bytes — ZIP validado')
