"""Build plugin.js (shader and artwork inlined) and dev/harness.html for browser testing.

Usage: python build.py
"""
import base64
import pathlib

root = pathlib.Path(__file__).parent
src = (root / "src" / "plugin.src.js").read_text(encoding="utf-8")
frag = (root / "src" / "coast.frag").read_text(encoding="utf-8")
assert "`" not in frag and "${" not in frag, "the shader is inlined into a JS template literal"


def data_url(name, mime):
    return f"data:{mime};base64," + base64.b64encode((root / "art" / name).read_bytes()).decode("ascii")


art = {
    "__ART_DAY__": data_url("day.jpg", "image/jpeg"),
    "__ART_NIGHT__": data_url("night.jpg", "image/jpeg"),
    "__ART_MASK__": data_url("mask.png", "image/png"),
}
out = src.replace("__FRAG__", frag)
for key, value in art.items():
    assert out.count(key) == 1, key
    out = out.replace(key, value)
(root / "plugin.js").write_text(out, encoding="utf-8", newline="\n")

engine = out[out.index("// ENGINE-BEGIN"):out.index("// ENGINE-END")]
harness = (root / "src" / "harness.html").read_text(encoding="utf-8").replace("/*ENGINE*/", engine)
# The harness loads the artwork from the files beside it rather than inlining it.
harness = harness.replace("/*ART*/", "{ uDayTex: '../art/day.jpg', uNightTex: '../art/night.jpg', uMaskTex: '../art/mask.png' }")
(root / "dev").mkdir(exist_ok=True)
(root / "dev" / "harness.html").write_text(harness, encoding="utf-8", newline="\n")
print("built plugin.js,", len(out) // 1024, "KB")
