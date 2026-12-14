/* Public feedback board. Supabase credentials here are browser publishable credentials. */
let feedbackClient;

async function mountFeedbackBoard(root, exercise) {
  root.innerHTML = `
    <header class="page-head"><div>
      <h1 class="page-title">反馈讨论区</h1>
      <p class="page-sub">分享复习建议，也可以给你希望优先改进的反馈点赞。</p>
    </div></header>
    <div class="card feedback-panel">
      <p data-status role="status"></p>
      <div data-login hidden>
        <button class="chip active" type="button" data-github>使用 GitHub 登录</button>
      </div>
      <form data-comment hidden>
        <p data-exercise hidden></p>
        <label>公开昵称 <input name="nickname" required maxlength="20"></label>
        <label>反馈内容 <textarea name="body" required minlength="5" maxlength="1000" rows="4" placeholder="请勿填写个人联系方式"></textarea></label>
        <button class="chip active">发布反馈</button>
        <button class="chip" type="button" data-logout>退出登录</button>
      </form>
    </div>
    <div class="feedback-toolbar" hidden>
      <label>排序 <select data-sort><option value="hot">点赞最多</option><option value="new">最新发布</option></select></label>
      <button class="chip" type="button" data-refresh>刷新</button>
    </div>
    <div data-feed></div>
    <button class="chip" type="button" data-more hidden>加载更多</button>`;
  const get = (selector) => root.querySelector(selector);
  const status = get("[data-status]");
  const cfg = window.SITE_CONFIG || {};
  if (!cfg.feedbackUrl || !cfg.feedbackPublishableKey) {
    status.textContent = "讨论区暂未开放。";
    return;
  }

  const login = get("[data-login]");
  const comment = get("[data-comment]");
  const feed = get("[data-feed]");
  const sort = get("[data-sort]");
  const more = get("[data-more]");
  const pageSize = 20;
  let offset = 0;
  let user = null;
  let busy = false;
  let client;

  if (exercise) {
    const context = get("[data-exercise]");
    context.hidden = false;
    context.textContent = `关联题目：${exercise.id} · ${exercise.title}`;
  }

  async function run(action, failure) {
    if (busy) return;
    busy = true;
    const controls = [...root.querySelectorAll("button, select")];
    controls.forEach((control) => { control.disabled = true; });
    status.textContent = "";
    try {
      await action();
    } catch {
      status.textContent = failure;
    } finally {
      busy = false;
      controls.forEach((control) => { control.disabled = false; });
    }
  }

  function showSession(session) {
    user = session?.user || null;
    login.hidden = !!user;
    comment.hidden = !user;
  }

  async function loadFeed(reset = true) {
    const from = reset ? 0 : offset;
    let request = client.from("feedback_feed").select("*");
    if (sort.value === "hot") request = request.order("like_count", { ascending: false });
    const { data, error } = await request.order("created_at", { ascending: false })
      .order("id", { ascending: false }).range(from, from + pageSize);
    if (error) throw error;

    if (reset) feed.replaceChildren();
    const existing = new Set([...feed.children].map((item) => item.dataset.commentId));
    for (const row of data.slice(0, pageSize)) {
      if (existing.has(String(row.id))) continue;
      const item = document.createElement("article");
      item.className = "card feedback-item";
      item.dataset.commentId = row.id;
      item.innerHTML = '<header><strong></strong> <time></time></header><small></small><p></p><button class="chip" type="button"></button>';
      item.querySelector("strong").textContent = row.nickname;
      const time = item.querySelector("time");
      time.dateTime = row.created_at;
      time.textContent = new Date(row.created_at).toLocaleString("zh-CN");
      item.querySelector("small").textContent = row.exercise_id ? `题目 ${row.exercise_id}` : "";
      item.querySelector("p").textContent = row.body;
      const like = item.querySelector("button");
      like.textContent = `${row.liked ? "已赞" : "点赞"} · ${row.like_count}`;
      like.classList.toggle("active", row.liked);
      like.setAttribute("aria-pressed", String(row.liked));
      like.onclick = () => {
        if (!user) {
          status.textContent = "请先使用 GitHub 登录。";
          get("[data-github]").focus();
          return;
        }
        return run(async () => {
          const votes = client.from("feedback_likes");
          const { error } = row.liked
            ? await votes.delete().eq("comment_id", row.id).eq("voter_id", user.id)
            : await votes.insert({ comment_id: row.id });
          if (error && error.code !== "23505") throw error;
          await loadFeed();
        }, "点赞状态更新失败，请刷新后再试。");
      };
      feed.append(item);
    }
    if (reset && !data.length) feed.textContent = "还没有反馈。";
    offset = from + Math.min(data.length, pageSize);
    more.hidden = data.length <= pageSize;
  }

  await run(async () => {
    feedbackClient ??= import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm")
      .then(({ createClient }) => createClient(cfg.feedbackUrl, cfg.feedbackPublishableKey,
        { auth: { flowType: "pkce", detectSessionInUrl: false } }))
      .catch((error) => { feedbackClient = null; throw error; });
    client = await feedbackClient;
    const callback = new URL(location.href);
    if (callback.searchParams.get("feedback_login") === "1") {
      const code = callback.searchParams.get("code");
      const failed = callback.searchParams.has("error");
      for (const key of ["feedback_login", "feedback_exercise", "code", "error", "error_code", "error_description"]) {
        callback.searchParams.delete(key);
      }
      history.replaceState(null, "", callback);
      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) status.textContent = "GitHub 登录未完成，请重新登录。";
      } else if (failed) {
        status.textContent = "GitHub 登录未完成，请重新登录。";
      }
    }
    const { data } = await client.auth.getSession();
    showSession(data.session);
    get(".feedback-toolbar").hidden = false;
    await loadFeed();
  }, "暂时无法加载讨论区。请刷新页面后重试。");
  if (!client || !root.isConnected) return;

  get("[data-github]").onclick = () => run(async () => {
    const redirect = new URL(location.pathname, location.origin);
    redirect.searchParams.set("feedback_login", "1");
    if (exercise) redirect.searchParams.set("feedback_exercise", exercise.id);
    const { error } = await client.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: redirect.href },
    });
    if (error) throw error;
  }, "无法打开 GitHub 登录，请稍后重试。");

  get("[data-logout]").onclick = () => run(async () => {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;
    showSession(null);
    await loadFeed();
  }, "退出未完成，请刷新页面后重试。");
  comment.onsubmit = (event) => {
    event.preventDefault();
    return run(async () => {
      const nickname = comment.elements.nickname.value.trim();
      const body = comment.elements.body.value.trim();
      if (!nickname || body.length < 5) {
        status.textContent = "请填写昵称，并写至少 5 个字的反馈。";
        return;
      }
      const { error } = await client.from("feedback_comments").insert({
        nickname, body, exercise_id: exercise?.id || null,
      });
      if (error) throw error;
      comment.elements.body.value = "";
      sort.value = "new";
      try {
        await loadFeed();
        status.textContent = "反馈已发布。";
      } catch {
        status.textContent = "反馈已发布。列表刷新失败，请点击刷新。";
      }
    }, "反馈未能发布，请稍后再试。");
  };
  const refresh = () => run(() => loadFeed(), "列表刷新失败，请重试。");
  sort.onchange = refresh;
  get("[data-refresh]").onclick = refresh;
  more.onclick = () => run(() => loadFeed(false), "加载失败，请重试。");
}
