"""Build plugin.js (shader inlined) and dev/harness.html for browser testing.

Usage: python build.py
"""
import pathlib

root = pathlib.Path(__file__).parent
src = (root / "src" / "plugin.src.js").read_text(encoding="utf-8")
frag = (root / "src" / "coast.frag").read_text(encoding="utf-8")
assert "`" not in frag and "${" not in frag, "the shader is inlined into a JS template literal"
out = src.replace("__FRAG__", frag)
(root / "plugin.js").write_text(out, encoding="utf-8", newline="\n")
engine = out[out.index("// ENGINE-BEGIN"):out.index("// ENGINE-END")]
harness = (root / "src" / "harness.html").read_text(encoding="utf-8").replace("/*ENGINE*/", engine)
(root / "dev").mkdir(exist_ok=True)
(root / "dev" / "harness.html").write_text(harness, encoding="utf-8", newline="\n")
print("built plugin.js,", len(out), "bytes")
