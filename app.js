// ======================
// StudyLink+ — app.js (corrigido e SPA)
// ======================

// Insira seu projeto Supabase aqui:
const SUPABASE_URL = "https://bgfvhfeowuavlxysxfpp.supabase.co"; // <-- troque se precisar
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJnZnZoZmVvd3Vhdmx4eXN4ZnBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0MTQxNzMsImV4cCI6MjA3Nzk5MDE3M30.xQ8IIdsvw6CK1uqc4eHsJveBZsb-6SxEUUi42v5xPD0"; // <-- sua anon key
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ----- Elementos -----
const welcomePage = document.getElementById('welcomePage');
const loginPage = document.getElementById('loginPage');
const dashboard = document.getElementById('dashboard');

const enterBtn = document.getElementById('enterBtn');
const backToWelcome = document.getElementById('backToWelcome');

const emailEl = document.getElementById('email');
const passwordEl = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const authMessage = document.getElementById('authMessage');

const logoutBtn = document.getElementById('logoutBtn');
const userEmailSpan = document.getElementById('userEmail');

const createGroupBtn = document.getElementById('createGroupBtn');
const groupsList = document.getElementById('groups');

const addGoalBtn = document.getElementById('addGoalBtn');
const goalInput = document.getElementById('goalInput');
const goalsList = document.getElementById('goals');

const toggleChatBtn = document.getElementById('toggleChatBtn');
const chatSection = document.getElementById('chatSection');
const sendMsgBtn = document.getElementById('sendMsgBtn');
const messageInput = document.getElementById('messageInput');
const messagesBox = document.getElementById('messages');

const themeToggle = document.getElementById('themeToggle');

// Permitir enviar mensagem com Enter
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMsgBtn.click();
  }
});

// ----- Helpers de UI -----
function show(element){ element.classList.remove('hidden'); element.classList.add('visible'); }
function hide(element){ element.classList.add('hidden'); element.classList.remove('visible'); }
function showLogin(){ hide(welcomePage); show(loginPage); hide(dashboard); }
function showWelcome(){ show(welcomePage); hide(loginPage); hide(dashboard); }
function showDash(){ hide(welcomePage); hide(loginPage); show(dashboard); }

// ----- Evento: tela de boas-vindas 'Entrar' -----
enterBtn.addEventListener('click', () => showLogin());
backToWelcome.addEventListener('click', () => showWelcome());

// ----- Autenticação: Login / Cadastro -----
loginBtn.addEventListener('click', async () => {
  authMessage.textContent = '';
  const email = (emailEl.value || '').trim();
  const password = (passwordEl.value || '').trim();
  if (!email || !password) { authMessage.textContent = 'Preencha e-mail e senha.'; return; }

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { authMessage.textContent = 'Erro ao entrar: ' + error.message; return; }
  // sucesso
  authMessage.textContent = 'Bem-vindo!';
  // show dashboard via sessão
  await initAfterLogin();
});

registerBtn.addEventListener('click', async () => {
  authMessage.textContent = '';
  const email = (emailEl.value || '').trim();
  const password = (passwordEl.value || '').trim();
  if (!email || !password) { authMessage.textContent = 'Preencha e-mail e senha.'; return; }

  const { data, error } = await supabaseClient.auth.signUp({ email, password });
  if (error) { authMessage.textContent = 'Erro ao cadastrar: ' + error.message; return; }
  authMessage.textContent = 'Cadastro realizado! Verifique seu e-mail. Agora faça login.';
});

// ----- Logout -----
logoutBtn.addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
  showWelcome();
});

// ----- Verificar sessão ao carregar e reagir a mudanças -----
async function init() {
  // checa sessão atual
  const { data } = await supabaseClient.auth.getSession();
  if (data?.session) {
    await initAfterLogin();
  } else {
    showWelcome();
  }

  // ouve mudanças de autenticação (login/logout)
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session) initAfterLogin();
    else showWelcome();
  });
}

async function initAfterLogin(){
  // mostra o dashboard e carrega dados do usuário
  const { data } = await supabaseClient.auth.getSession();
  const user = data?.session?.user;
  userEmailSpan.textContent = user?.email ?? '';
  showDash();
  await loadGroups();
  await loadMessages();
  // limpa inputs de login
  emailEl.value = '';
  passwordEl.value = '';
  authMessage.textContent = '';
}

// ----- Grupos -----
createGroupBtn.addEventListener('click', async () => {
  const name = (prompt('Nome do grupo:') || '').trim();
  if (!name) return;

  // Verifica se está logado antes de criar grupo (RLS pode exigir isso)
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    alert('Você precisa estar logado para criar um grupo');
    return;
  }

  createGroupBtn.disabled = true;
  try {
    // tenta inserir e retorna o registro criado para confirmação
    const { data, error } = await supabaseClient.from('groups').insert([{ name }]).select();
    if (error) {
      console.error('Erro inserir grupo:', error);
      alert('Erro ao criar grupo: ' + (error.message || JSON.stringify(error)));
      return;
    }
    await loadGroups();
    // feedback simples
    // (pode ser removido depois)
    alert('Grupo criado: ' + name);
  } catch (err) {
    console.error('Erro inesperado ao criar grupo:', err);
    alert('Erro inesperado ao criar grupo: ' + (err.message || err));
  } finally {
    createGroupBtn.disabled = false;
  }
});

async function loadGroups(){
  const { data, error } = await supabaseClient.from('groups').select('*').order('created_at', { ascending: false });
  if (error) {
    console.error('Erro ao carregar grupos:', error);
    groupsList.innerHTML = '<li style="color: red">Erro ao carregar grupos</li>';
    return;
  }
  if (!data || data.length === 0) {
    groupsList.innerHTML = '<li style="color: #666">Nenhum grupo criado ainda</li>';
    return;
  }
  groupsList.innerHTML = (data || []).map(g => `<li>${escapeHtml(g.name)}</li>`).join('');
}

// ----- Metas -----
addGoalBtn.addEventListener('click', () => {
  const text = (goalInput.value || '').trim();
  if (!text) return;
  goalsList.innerHTML += `<li>${escapeHtml(text)}</li>`;
  goalInput.value = '';
});

// ----- Chat -----
toggleChatBtn.addEventListener('click', async () => {
  if (chatSection.classList.contains('hidden')) {
    show(chatSection);
    await loadMessages(); // Carrega mensagens quando abrir o chat
  } else {
    hide(chatSection);
  }
});

sendMsgBtn.addEventListener('click', async () => {
  const txt = (messageInput.value || '').trim();
  if (!txt) return;

  // Verifica se está logado
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    alert('Você precisa estar logado para enviar mensagens');
    return;
  }
  
  // Desabilita o botão durante o envio
  sendMsgBtn.disabled = true;
  try {
    const { data: { user } } = await supabaseClient.auth.getUser();
    const { error } = await supabaseClient.from('messages').insert([{ 
      conteudo: txt,
      user_id: user.id,
      user_email: user.email
    }]);
    if (error) {
      console.error('Erro ao enviar mensagem:', error);
      // fallback: se a tabela não tem user_email/user_id, tenta inserir somente conteudo
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('user_email') || msg.includes('user_id') || msg.includes('row-level security') || msg.includes('could not find')) {
        try {
          const { error: e2 } = await supabaseClient.from('messages').insert([{ conteudo: txt }]);
          if (e2) {
            console.error('Fallback também falhou:', e2);
            alert('Erro ao enviar mensagem (fallback): ' + (e2.message || JSON.stringify(e2)));
            return;
          }
          messageInput.value = '';
          await loadMessages();
          return;
        } catch (e) {
          console.error('Erro inesperado no fallback:', e);
          alert('Erro inesperado ao enviar mensagem: ' + (e.message || e));
          return;
        }
      }
      alert('Erro do Supabase: ' + error.message);
      return;
    }
    messageInput.value = '';
    await loadMessages();
  } catch (err) {
    console.error('Erro inesperado:', err);
    alert('Erro detalhado: ' + err.message);
  } finally {
    sendMsgBtn.disabled = false;
  }
});

async function loadMessages(){
  try {
    const { data, error } = await supabaseClient.from('messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(200);
    
    if (error) {
      console.error('Erro ao carregar mensagens:', error);
      messagesBox.innerHTML = '<div class="msg" style="color: red">Erro ao carregar mensagens. Tente novamente.</div>';
      return;
    }
    
    if (!data || data.length === 0) {
      messagesBox.innerHTML = '<div class="msg" style="color: #666">Nenhuma mensagem ainda. Seja o primeiro a enviar!</div>';
      return;
    }
    
    messagesBox.innerHTML = (data || []).map(m => {
      const sender = m.user_email || 'Anônimo';
      let timeLabel = '';
      try {
        const d = new Date(m.created_at);
        timeLabel = isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR');
      } catch (e) {
        timeLabel = '';
      }
      return (`<div class="msg">
          <div class="meta"><strong>${escapeHtml(sender)}</strong>
            ${timeLabel ? `<span class="time"> — ${escapeHtml(timeLabel)}</span>` : ''}
          </div>
          <div class="content">${escapeHtml(m.conteudo)}</div>
        </div>`);
    }).join('');
    messagesBox.scrollTop = messagesBox.scrollHeight;
  } catch (err) {
    console.error('Erro inesperado:', err);
    messagesBox.innerHTML = '<div class="msg" style="color: red">Erro ao carregar mensagens. Tente novamente.</div>';
  }
}

// ----- Tema -----
themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  themeToggle.textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
});

// ----- util -----
function escapeHtml(str = '') {
  return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
}

// inicializa
init();
