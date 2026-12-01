#!/usr/bin/env python3
"""
mock-solana-rpc.py — 本地模拟 Solana JSON-RPC，用来端到端验证 payroll.js 的链上分支。

真实 RPC 端点在一些网络环境下不可达（代理 502），但链上解析逻辑仍需要验证：
从 getTokenSupply 拿总量、从 getTokenLargestAccounts 拿前 N 大账户、再从
getMultipleAccounts 的 base64 数据里抠出 owner 公钥（offset 32..64）并用
base58 编码回钱包地址。

这里就按真实响应格式构造假数据，owner 用的是真实的 base58 地址解码出来的
字节，所以前端解析回来后应当逐字一致 —— 能验证到 bs58 实现的正确性。

用法：
    python tools/mock-solana-rpc.py [--port 8799]

然后浏览器控制台执行：
    Piaoshu.Payroll.config.rpc = 'http://127.0.0.1:8799'
    Piaoshu.Payroll.config.mint = 'MockMint111111111111111111111111111111111'
    Piaoshu.Payroll.config.poolSol = 50
    Piaoshu.Payroll.load()
"""

import argparse
import base64
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

# 真实的 base58 地址 -> 32 字节。用它们当 owner，前端解回来必须一模一样。
OWNER_ADDRESSES = [
    "So11111111111111111111111111111111111111112",
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
    "11111111111111111111111111111111",
    "BPFLoaderUpgradeab1e11111111111111111111111",
    "SysvarRent111111111111111111111111111111111",
    "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
    "ComputeBudget111111111111111111111111111111",
]

DECIMALS = 9
TOTAL_UI = 1_000_000_000.0          # 10 亿枚
SHARES = [0.21, 0.17, 0.13, 0.09, 0.07, 0.05, 0.03, 0.02]   # 占比，递减


def b58decode(s):
    n = 0
    for ch in s:
        n = n * 58 + B58.index(ch)
    out = []
    while n > 0:
        out.insert(0, n & 0xFF)
        n >>= 8
    for ch in s:
        if ch != "1":
            break
        out.insert(0, 0)
    return bytes(out)


def token_account_data(owner_bytes, amount_raw):
    """SPL Token account: mint[32] owner[32] amount[8 LE]"""
    mint = bytes([7] * 32)
    return mint + owner_bytes + amount_raw.to_bytes(8, "little")


def build_token_accounts():
    accounts = []
    for i, (addr, share) in enumerate(zip(OWNER_ADDRESSES, SHARES)):
        owner_bytes = b58decode(addr)
        assert len(owner_bytes) == 32, (addr, len(owner_bytes))
        amount_raw = int(TOTAL_UI * share * (10 ** DECIMALS))
        accounts.append({
            "address": "TokenAcct%02d%s" % (i, "x" * 30),
            "amount": str(amount_raw),
            "decimals": DECIMALS,
            "uiAmount": amount_raw / (10 ** DECIMALS),
            "uiAmountString": str(amount_raw / (10 ** DECIMALS)),
            "_owner_bytes": owner_bytes,
            "_raw": amount_raw,
        })
    return accounts


TOKEN_ACCOUNTS = build_token_accounts()


class Handler(BaseHTTPRequestHandler):
    def _send(self, payload):
        body = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        try:
            req = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            self._send({"jsonrpc": "2.0", "id": None,
                        "error": {"code": -32700, "message": "Parse error"}})
            return

        rid = req.get("id", 1)
        method = req.get("method")
        params = req.get("params") or []

        if method == "getTokenSupply":
            result = {
                "context": {"slot": 250000000},
                "value": {
                    "amount": str(int(TOTAL_UI * (10 ** DECIMALS))),
                    "decimals": DECIMALS,
                    "uiAmount": TOTAL_UI,
                    "uiAmountString": str(TOTAL_UI),
                },
            }
        elif method == "getTokenLargestAccounts":
            result = {
                "context": {"slot": 250000000},
                "value": [
                    {k: v for k, v in a.items() if not k.startswith("_")}
                    for a in TOKEN_ACCOUNTS
                ],
            }
        elif method == "getMultipleAccounts":
            keys = params[0] if params else []
            by_addr = {a["address"]: a for a in TOKEN_ACCOUNTS}
            value = []
            for key in keys:
                acc = by_addr.get(key)
                if not acc:
                    value.append(None)
                    continue
                raw = token_account_data(acc["_owner_bytes"], acc["_raw"])
                value.append({
                    "data": [base64.b64encode(raw).decode(), "base64"],
                    "executable": False,
                    "lamports": 2039280,
                    "owner": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
                    "rentEpoch": 0,
                    "space": 165,
                })
            result = {"context": {"slot": 250000000}, "value": value}
        else:
            self._send({"jsonrpc": "2.0", "id": rid,
                        "error": {"code": -32601, "message": "Method not found"}})
            return

        self._send({"jsonrpc": "2.0", "id": rid, "result": result})

    def log_message(self, fmt, *args):
        print("  rpc  %s" % (fmt % args))


def main():
    parser = argparse.ArgumentParser(description="Mock Solana JSON-RPC for payroll.js")
    parser.add_argument("--port", type=int, default=8799)
    args = parser.parse_args()

    print("mock solana rpc on http://127.0.0.1:%d" % args.port)
    print("  %d holders, total %.0f tokens, decimals %d"
          % (len(TOKEN_ACCOUNTS), TOTAL_UI, DECIMALS))
    print("  owner addresses are real base58 -> front-end must decode them back verbatim")
    HTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
