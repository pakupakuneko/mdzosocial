let currentAccount = null;
let replyTo = null;

const accountForm = document.querySelector("#account-form");
const postForm = document.querySelector("#post-form");
const postsElement = document.querySelector("#posts");

accountForm.addEventListener("submit", async (event) => {
  event.preventEvent?.();
  event.preventDefault();
  const id = document.querySelector("#account-id").value;
  const displayName = document.querySelector("#display-name").value;
  const response = await fetch("/api/accounts", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, displayName })
  });
  const result = await response.json();
  if (!response.ok) return alert(result.error);
  currentAccount = result;
  document.querySelector("#current-account").textContent = `@${result.id}（${result.displayName}）でログイン中`;
  accountForm.reset();
});

postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentAccount) return alert("先にアカウントを作成してください");
  const content = document.querySelector("#post-content").value;
  const response = await fetch("/api/posts", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId: currentAccount.id, content, replyTo })
  });
  const result = await response.json();
  if (!response.ok) return alert(result.error);
  replyTo = null;
  document.querySelector("#reply-label").textContent = "";
  postForm.reset();
  loadPosts();
});

async function loadPosts() {
  const response = await fetch("/api/posts");
  const posts = await response.json();
  postsElement.innerHTML = posts.map((post) => `
    <article class="post">
      ${post.replyTo ? `<div class="reply">返信先: ${escapeHtml(post.replyTo)}</div>` : ""}
      <div class="post-author">@${escapeHtml(post.authorId)}</div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <button data-like="${post.id}">♡ ${post.likeCount}</button>
      <button data-reply="${post.id}">返信</button>
    </article>
  `).join("");

  document.querySelectorAll("[data-like]").forEach((button) => button.addEventListener("click", () => likePost(button.dataset.like)));
  document.querySelectorAll("[data-reply]").forEach((button) => button.addEventListener("click", () => {
    if (!currentAccount) return alert("先にアカウントを作成してください");
    replyTo = button.dataset.reply;
    document.querySelector("#reply-label").textContent = "返信モード";
    document.querySelector("#post-content").focus();
  }));
}

async function likePost(postId) {
  if (!currentAccount) return alert("先にアカウントを作成してください");
  const response = await fetch(`/api/posts/${encodeURIComponent(postId)}/like`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId: currentAccount.id })
  });
  if (!response.ok) { const result = await response.json(); alert(result.error); return; }
  loadPosts();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[character]);
}

loadPosts();
