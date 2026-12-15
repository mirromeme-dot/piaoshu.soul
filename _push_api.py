import base64, json, os, subprocess, sys

REPO = "mirromeme-dot/piaoshu.soul"

base_sha = subprocess.check_output(["gh", "api", f"repos/{REPO}/git/refs/heads/main", "--jq", ".object.sha"], text=True).strip()
print("base_sha", base_sha[:12])

tree_sha = subprocess.check_output(["gh", "api", f"repos/{REPO}/git/commits/{base_sha}", "--jq", ".tree.sha"], text=True).strip()
print("base_tree", tree_sha[:12])

files = []
for root, dirs, fnames in os.walk("."):
    if ".git" in dirs:
        dirs.remove(".git")
    for f in fnames:
        path = os.path.join(root, f).replace("\\", "/")
        if path.startswith("./"):
            path = path[2:]
        files.append(path)
files.sort()
print("files", len(files))

items = []
for path in files:
    try:
        with open(path, "rb") as fh:
            data = fh.read()
    except Exception as e:
        print("skip", path, e)
        continue
    if b"\x00" in data or not data:
        enc = base64.b64encode(data).decode()
        payload = {"encoding": "base64", "content": enc}
    else:
        try:
            text = data.decode("utf-8")
            payload = {"encoding": "utf-8", "content": text}
        except UnicodeDecodeError:
            enc = base64.b64encode(data).decode()
            payload = {"encoding": "base64", "content": enc}
    with open("_blob.json", "w", encoding="utf-8") as out:
        json.dump(payload, out)
    res = subprocess.run(
        ["gh", "api", f"repos/{REPO}/git/blobs", "--input", "_blob.json", "--jq", ".sha"],
        capture_output=True, text=True
    )
    if res.returncode != 0:
        print("blob fail", path, res.stderr[:200])
        sys.exit(1)
    sha = res.stdout.strip()
    mode = "100755" if os.access(path, os.X_OK) and not path.startswith(".") else "100644"
    items.append({"path": path, "mode": mode, "type": "blob", "sha": sha})
    if len(items) % 20 == 0:
        print("  blob", len(items), path)

print("creating tree with", len(items), "items")
with open("_tree.json", "w", encoding="utf-8") as out:
    json.dump({"base_tree": tree_sha, "tree": items}, out)
res = subprocess.run(
    ["gh", "api", f"repos/{REPO}/git/trees", "--input", "_tree.json", "--jq", ".sha"],
    capture_output=True, text=True
)
if res.returncode != 0:
    print("tree fail", res.stderr[:400])
    sys.exit(1)
new_tree = res.stdout.strip()
print("new_tree", new_tree[:12])

with open("_commit.json", "w", encoding="utf-8") as out:
    json.dump({"message": "driftwalker: 狗叙事 + Quote.xls 办公命名 + Cloudflare Pages 部署", "tree": new_tree, "parents": [base_sha]}, out)
res = subprocess.run(
    ["gh", "api", f"repos/{REPO}/git/commits", "--input", "_commit.json", "--jq", ".sha"],
    capture_output=True, text=True
)
if res.returncode != 0:
    print("commit fail", res.stderr[:400])
    sys.exit(1)
new_commit = res.stdout.strip()
print("new_commit", new_commit[:12])

with open("_ref.json", "w", encoding="utf-8") as out:
    json.dump({"sha": new_commit, "force": False}, out)
res = subprocess.run(
    ["gh", "api", "-X", "PATCH", f"repos/{REPO}/git/refs/heads/main", "--input", "_ref.json", "--jq", ".object.sha"],
    capture_output=True, text=True
)
if res.returncode != 0:
    print("ref update fail", res.stderr[:400])
    sys.exit(1)
print("updated main to", res.stdout.strip()[:12])
