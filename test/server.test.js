node:test
node:assert/strict

const { server, users, posts, likes } = require("../server");

describe("mdzosocial API", () => {
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(() => server.close());

  beforeEach(() => {
    users.clear(); posts.length = 0; likes.clear();
  });

  it("creates an account only when the ID is valid", async () => {
    let response = await fetch(`${baseUrl}/api/accounts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "a", displayName: "Test" })
    });
    assert.equal(response.status, 400);

    response = await fetch(`${baseUrl}/api/accounts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "test", displayName: "Test" })
    });
    assert.equal(response.status, 201);
  });

  it("creates posts and replies", async () => {
    await fetch(`${baseUrl}/api/accounts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "test" })
    });
    let response = await fetch(`${baseUrl}/api/posts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accountId: "test", content: "Hello" })
    });
    const post = await response.json();
    assert.equal(response.status, 201);

    response = await fetch(`${baseUrl}/api/posts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accountId: "test", content: "Reply", replyTo: post.id })
    });
    assert.equal(response.status, 201);
  });

  it("toggles a like", async () => {
    await fetch(`${baseUrl}/api/accounts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "test" })
    });
    const postResponse = await fetch(`${baseUrl}/api/posts`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accountId: "test", content: "Like me" })
    });
    const post = await postResponse.json();

    let response = await fetch(`${baseUrl}/api/posts/${post.id}/like`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accountId: "test" })
    });
    let result = await response.json();
    assert.equal(result.liked, true);
    assert.equal(result.likeCount, 1);

    response = await fetch(`${baseUrl}/api/posts/${post.id}/like`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accountId: "test" })
    });
    result = await response.json();
    assert.equal(result.liked, false);
    assert.equal(result.likeCount, 0);
  });
});
