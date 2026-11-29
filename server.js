"use strict";

const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const port = Number(process.env.PORT || 3000);

const users = new Map();
const posts = [];
const likes = new Map();

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
};

const readJson = async (req) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    throw new Error("Invalid JSON");
  }
};

const normalizeId = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";

const publicPost = (post) => ({
  ...post,
  likeCount: likes.get(post.id)?.size || 0
});

const buildTimeline = () => posts
  .slice()
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  .map(publicPost);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  try {
    if (req.method === "GET" && url.pathname === "/") {
      const html = await readFile(path.join(__dirname, "public", "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    if (req.method === "GET" && url.pathname === "/app.js") {
      const js = await readFile(path.join(__dirname, "public", "app.js"));
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      return res.end(js);
    }

    if (req.method === "GET" && url.pathname === "/style.css") {
      const css = await readFile(path.join(__dirname, "public", "style.css"));
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
      return res.end(css);
    }

    if (req.method === "POST" && url.pathname === "/api/accounts") {
      const { id, displayName } = await readJson(req);
      const accountId = normalizeId(id);
      if (!/^[a-z0-9_]{2,20}$/.test(accountId)) {
        return json(res, 400, { error: "IDは英小文字、数字、アンダースコアを使い、2〜20文字にしてください" });
      }
      if (users.has(accountId)) return json(res, 409, { error: "そのIDは既に使われています" });

      const name = typeof displayName === "string" && displayName.trim()
        ? displayName.trim().slice(0, 50)
        : accountId;
      users.set(accountId, { id: accountId, displayName: name, createdAt: new Date().toISOString() });
      return json(res, 201, users.get(accountId));
    }

    if (req.method === "POST" && url.pathname === "/api/posts") {
      const { accountId, content, replyTo } = await readJson(req);
      const authorId = normalizeId(accountId);
      if (!users.has(authorId)) return json(res, 404, { error: "アカウントが見つかりません" });
      if (typeof content !== "string" || !content.trim()) return json(res, 400, { error: "投稿内容を入力してください" });

      const target = replyTo ? posts.find((post) => post.id === replyTo) : null;
      if (replyTo && !target) return json(res, 404, { error: "返信先が見つかりません" });

      const post = {
        id: randomUUID(),
        authorId,
        content: content.trim().slice(0, 280),
        replyTo: replyTo || null,
        createdAt: new Date().toISOString()
      };
      posts.push(post);
      likes.set(post.id, new Set());
      return json(res, 201, publicPost(post));
    }

    if (req.method === "POST" && /^\/api\/posts\/[^/]+\/like$/.test(url.pathname)) {
      const postId = decodeURIComponent(url.pathname.split("/")[3]);
      const { accountId } = await readJson(req);
      const likerId = normalizeId(accountId);
      if (!users.has(likerId)) return json(res, 404, { error: "アカウントが見つかりません" });
      if (!posts.some((post) => post.id === postId)) return json(res, 404, { error: "投稿が見つかりません" });

      const likedBy = likes.get(postId);
      const liked = !likedBy.has(likerId);
      liked ? likedBy.add(likerId) : likedBy.delete(likerId);
      return json(res, 200, { liked, likeCount: likedBy.size });
    }

    if (req.method === "GET" && url.pathname === "/api/posts") {
      return json(res, 200, buildTimeline());
    }

    if (req.method === "GET" && /^\/api\/accounts\/[^/]+$/.test(url.pathname)) {
      const accountId = normalizeId(decodeURIComponent(url.pathname.split("/")[3]));
      const account = users.get(accountId);
      if (!account) return json(res, 404, { error: "アカウントが見つかりません" });
      const accountPosts = posts
        .filter((post) => post.authorId === accountId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(publicPost);
      return json(res, 200, { account, posts: accountPosts });
    }

    json(res, 404, { error: "Not found" });
  } catch (error) {
    json(res, error.message === "Invalid JSON" ? 400 : 500, { error: error.message });
  }
});

if (require.main === module) {
  server.listen(port, () => console.log(`mdzosocial running at http://localhost:${port}`));
}

module.exports = { server, users, posts, likes };
