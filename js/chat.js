// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  LUMEN CHAT — Frontend
//  Backend: /.netlify/functions/chat (see LumenChat_CodeSpec_v1.md)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const API       = '/api/chat';
const ROUTE_SIG = '[ROUTE_CTA]';
const EMAIL     = 'hello@lumensolutions.co';
const OPENER    = "Hi, I’m Lumen, the AI assistant at Lumen Solutions. You don’t need to know what to ask. Tell me what’s going on with your technology, and I’ll help you find a first step.";

// Conversation history sent to API
let history  = [];
let loading  = false;

const thread  = document.getElementById('chat-thread');
const input   = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');

// ── INIT ────────────────────────────────────────────────
function init() {
  // Render Lumen's opening message without an API call
  history.push({ role: 'assistant', content: OPENER });
  appendMsg('assistant', OPENER);
  input.focus();
}

// ── SEND ────────────────────────────────────────────────
async function send() {
  const text = input.value.trim();
  if (!text || loading) return;

  // Add user turn
  history.push({ role: 'user', content: text });
  appendMsg('user', text);
  input.value = '';
  resize();

  setLoading(true);
  const typing = showTyping();

  try {
    const res = await fetch(API, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ messages: history })
    });

    removeEl(typing);

    if (!res.ok) throw new Error(res.status);

    let reply;
    const ct = res.headers.get('content-type') || '';

    if (ct.includes('text/event-stream')) {
      reply = await consumeStream(res);
    } else {
      const data = await res.json();
      reply = data.content || data.message || fallbackMsg();
      appendMsg('assistant', reply);
    }

    history.push({ role: 'assistant', content: reply });

  } catch (err) {
    removeEl(typing);
    const msg = fallbackMsg();
    history.push({ role: 'assistant', content: msg });
    appendMsg('assistant', msg);
    console.warn('[LumenChat] API error:', err);
  }

  setLoading(false);
}

// ── STREAM ──────────────────────────────────────────────
async function consumeStream(res) {
  const { wrapper, bubble } = buildMsgEl('assistant');
  thread.appendChild(wrapper);

  const reader  = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '', full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });

    const lines = buf.split('\n');
    buf = lines.pop();

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const raw = line.slice(6).trim();
      if (raw === '[DONE]') continue;
      try {
        const j = JSON.parse(raw);
        // Support both Anthropic SSE shape and OpenAI-compatible shape
        const chunk = j.delta?.text
          || j.choices?.[0]?.delta?.content
          || '';
        full += chunk;
        bubble.innerHTML = md(stripSig(full));
        scrollDown();
      } catch { /* partial JSON — ignore */ }
    }
  }

  if (wantsCard(full)) appendRouteCTA();
  return full;
}

// ── RENDER HELPERS ───────────────────────────────────────
function appendMsg(role, content) {
  const { wrapper, bubble } = buildMsgEl(role);
  const display = stripSig(content);
  bubble.innerHTML = md(display);
  thread.appendChild(wrapper);
  scrollDown();
  if (wantsCard(content)) appendRouteCTA();
}

function buildMsgEl(role) {
  const isLumen = role === 'assistant';
  const wrapper = document.createElement('div');
  wrapper.className = `msg msg--${isLumen ? 'lumen' : 'user'}`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = isLumen ? 'L' : 'R';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  return { wrapper, bubble };
}

function showTyping() {
  const { wrapper, bubble } = buildMsgEl('assistant');
  wrapper.id = 'typing';
  bubble.innerHTML = '<div class="typing-dots"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  thread.appendChild(wrapper);
  scrollDown();
  return wrapper;
}

function appendRouteCTA() {
  // Build the email from everything the visitor wrote, in order (capped so the link stays valid)
  let said = history.filter(m => m.role === 'user').map(m => '- ' + m.content).join('\n');
  if (said.length > 1200) said = said.slice(0, 1200) + '...';
  const subject  = encodeURIComponent('Inquiry from the lumensolutions.co chat');
  const body     = encodeURIComponent(
    'Hello,\n\nI was chatting with the assistant on your site. Here is what I told it:\n\n'
    + said
    + '\n\nMy name:\nMy organization:\nBest way to reach me:\n'
  );
  const mailto = `mailto:${EMAIL}?subject=${subject}&body=${body}`;

  const card = document.createElement('div');
  card.className = 'route-cta';
  card.innerHTML = `
    <span class="route-cta-label">Ready to talk?</span>
    <p class="route-cta-title">Send this to us. We reply within one business day.</p>
    <p class="route-cta-sub">The assistant can only take you so far. The email opens with what you wrote here, so you don't have to repeat it.</p>
    <div class="route-cta-btns">
      <a class="cta-btn-primary" href="${mailto}" target="_top">Email us</a>
      <a class="cta-btn-secondary" href="contact.html" target="_top" style="text-decoration:none">Use the contact form</a>
      <button class="cta-btn-secondary" data-dismiss>Keep exploring</button>
    </div>
  `;
  card.querySelector('[data-dismiss]').addEventListener('click', function () { dismissCTA(this); });
  thread.appendChild(card);
  scrollDown();
}

function fallbackMsg() {
  return 'I hit a snag on my end. You can reach Richard directly at hello@lumensolutions.co — that\'s the most reliable path anyway. ' + ROUTE_SIG;
}

// The card marker only counts at the very end of a message
function stripSig(t) { return t.split(ROUTE_SIG).join('').replace(/ {2,}/g, ' ').trim(); }
function wantsCard(t) { return t.trim().endsWith(ROUTE_SIG); }

// Minimal markdown: bold + line breaks
function md(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');
}

// ── UI UTILS ────────────────────────────────────────────
function setLoading(state) {
  loading        = state;
  sendBtn.disabled = state;
  input.disabled   = state;
}

function removeEl(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
function scrollDown()  { thread.scrollTop = thread.scrollHeight; }

function dismissCTA(btn) {
  btn.closest('.route-cta').remove();
  input.focus();
}

function resize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 130) + 'px';
}

// ── EVENTS ──────────────────────────────────────────────
sendBtn.addEventListener('click', send);
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
});
input.addEventListener('input', resize);

// ── GO ──────────────────────────────────────────────────
init();
