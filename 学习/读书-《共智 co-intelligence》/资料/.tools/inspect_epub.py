import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

epub_path = Path("资料/原书/Co-Intelligence Living and Working with AI (Ethan Mollick) (z-library.sk, 1lib.sk, z-lib.sk).epub")

with zipfile.ZipFile(epub_path, "r") as z:
    names = z.namelist()
    print("=== EPUB files count:", len(names))
    opf_files = [n for n in names if n.endswith(".opf")]
    print("OPF:", opf_files)
    opf_data = z.read(opf_files[0])
    root = ET.fromstring(opf_data)
    ns = {"opf": "http://www.idpf.org/2007/opf", "dc": "http://purl.org/dc/elements/1.1/"}
    print("\n=== Metadata ===")
    for tag in ["title", "creator", "publisher", "date", "identifier", "language"]:
        elems = root.findall(f".//dc:{tag}", ns)
        for e in elems:
            print(f"  {tag}: {e.text}")

    manifest = {}
    for item in root.findall(".//opf:manifest/opf:item", ns):
        manifest[item.attrib["id"]] = (item.attrib["href"], item.attrib.get("media-type", ""))

    print("\n=== Spine ===")
    for idx, itemref in enumerate(root.findall(".//opf:spine/opf:itemref", ns), 1):
        idref = itemref.attrib["idref"]
        href, mtype = manifest.get(idref, ("?", "?"))
        print(f"  {idx:02d}. {idref} -> {href}")

    # Check NCX or nav
    ncx_files = [n for n in names if n.endswith(".ncx")]
    nav_files = [n for n in names if "nav" in n.lower() and n.endswith((".xhtml", ".html"))]
    print("\nNCX:", ncx_files, "NAV:", nav_files)
    if ncx_files:
        ncx_root = ET.fromstring(z.read(ncx_files[0]))
        ncx_ns = {"n": "http://www.daisy.org/z3986/2005/ncx/"}
        print("\n=== NCX TOC ===")
        for np in ncx_root.findall(".//n:navPoint", ncx_ns):
            label = np.find("n:navLabel/n:text", ncx_ns)
            content = np.find("n:content", ncx_ns)
            print(f"  {label.text if label is not None else '?'} -> {content.attrib['src'] if content is not None else '?'}")
