import { requestJson, showTime } from './shared.js';

const filters = document.querySelector('#filters');
const title = document.querySelector('#queue-title');
const status = document.querySelector('#load-status');
const refresh = document.querySelector('#refresh');
const tickets = document.querySelector('#tickets');
const pagination = document.querySelector('#pagination');
const search = new URLSearchParams(location.search);
const selected = search.get('equipe');
const page = Number(search.get('pagina') ?? 1);
const drafts = new Map();
const states = {
  pendente: 'Aguardando triagem',
  processando: 'Em triagem',
  triagem_manual: 'Triagem manual',
  encaminhado: 'Encaminhado',
};

function queueUrl(equipe, pagina = 1) {
  const params = new URLSearchParams();
  if (equipe) params.set('equipe', equipe);
  if (pagina > 1) params.set('pagina', String(pagina));
  return '/painel' + (params.size ? '?' + params : '');
}

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function inputField(label, field) {
  const group = node('label', label, 'editor-field');
  group.append(field);
  return group;
}

function selectField(name, options, current) {
  const select = node('select');
  select.name = name;
  for (const [value, label] of options) {
    const option = node('option', label);
    option.value = value;
    select.append(option);
  }
  select.value = current;
  return select;
}

function editor(ticket, action, label, getChanges = () => ({})) {
  const form = node('form', '', 'editor');
  const key = ticket.id + ':' + action;
  const button = node('button', label, 'secondary');
  const error = node('p', '', 'error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  form.append(button, error);
  form.dataset.draftKey = key;
  form.addEventListener('input', () => {
    drafts.set(key, Object.fromEntries(new FormData(form)));
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    error.hidden = true;
    try {
      await requestJson('/api/painel/atendimentos/' + ticket.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: action, revisao: ticket.revisao, ...getChanges(new FormData(form)) }),
      });
      drafts.delete(key);
      await load();
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  return { form, button };
}

function classificationEditor(ticket, equipes) {
  const { form, button } = editor(ticket, 'encaminhar', 'Salvar encaminhamento', (fields) => ({
    categoria: fields.get('categoria'),
    prioridade: fields.get('prioridade') || null,
    assunto: fields.get('assunto'),
  }));
  const team = selectField('categoria', [['', 'Escolha uma equipe'], ...Object.entries(equipes)], ticket.categoria || '');
  team.required = true;
  const priority = selectField('prioridade', [['', 'A definir'], ['alta', 'Alta']], ticket.prioridade || '');
  const subject = node('input');
  subject.name = 'assunto';
  subject.maxLength = 160;
  subject.value = ticket.assunto || '';
  subject.required = true;
  button.before(
    inputField('Equipe', team),
    inputField('Prioridade', priority),
    inputField('Assunto', subject),
  );
  return form;
}

function responseEditor(ticket) {
  const { form, button } = editor(ticket, 'aprovar', 'Aprovar resposta', (fields) => ({
    resposta: fields.get('resposta'),
  }));
  const reply = node('textarea');
  reply.name = 'resposta';
  reply.rows = 4;
  reply.maxLength = 3000;
  reply.required = true;
  reply.value = ticket.sugestao || '';
  button.before(inputField('Texto para revisão', reply), node('p', 'A aprovação registra o texto no atendimento.', 'note'));
  return form;
}

function makeTicket(ticket, equipes) {
  const details = node('details', '', 'card ticket');
  details.dataset.ticketId = ticket.id;
  const summary = node('summary');
  const identification = node('div', '', 'ticket-person');
  const subject = ticket.assunto || ticket.mensagem.replace(/\s+/g, ' ').slice(0, 100);
  identification.append(node('strong', subject), node('span', ticket.nome));
  const metadata = node('div', '', 'ticket-meta');
  const date = node('time');
  showTime(date, ticket.recebidoEm);
  metadata.append(date, node('span', states[ticket.estado], 'badge state-' + ticket.estado));
  summary.append(identification, metadata);
  details.append(summary);

  const content = node('div', '', 'ticket-body');
  const properties = node('dl', '', 'ticket-fields');
  for (const [label, value] of [
    ['Protocolo', ticket.id],
    ['E-mail', ticket.email],
    ['Equipe', equipes[ticket.categoria] || 'A definir'],
    ['Prioridade', ticket.prioridade === 'alta' ? 'Alta' : 'A definir'],
  ]) {
    properties.append(node('dt', label), node('dd', value));
  }
  content.append(properties, node('h3', 'Mensagem original'), node('p', ticket.mensagem, 'preserve-text'));
  if (ticket.motivoTriagem) content.append(node('p', ticket.motivoTriagem, 'note'));
  if (ticket.aprovadaEm) {
    const approvedAt = node('time');
    showTime(approvedAt, ticket.aprovadaEm);
    const approval = node('p', 'Aprovada em ', 'note');
    approval.append(approvedAt);
    content.append(node('h3', 'Resposta aprovada'), node('p', ticket.respostaAprovada, 'preserve-text suggestion'), approval);
  } else if (ticket.estado === 'encaminhado') {
    const correction = node('details', '', 'correction');
    correction.append(node('summary', 'Corrigir classificação'), classificationEditor(ticket, equipes));
    content.append(correction, responseEditor(ticket));
  } else if (ticket.estado === 'triagem_manual') {
    content.append(classificationEditor(ticket, equipes));
  } else {
    content.append(editor(ticket, 'assumir', 'Assumir triagem').form);
  }
  details.append(content);
  return details;
}

async function load() {
  refresh.disabled = true;
  status.hidden = false;
  status.textContent = 'Carregando atendimentos…';
  try {
    const result = await requestJson('/api/painel/atendimentos?' + search);
    const staticFilters = Array.from(filters.querySelectorAll('a')).slice(0, 2);
    const links = Object.entries(result.equipes).map(([key, label]) => {
      const link = node('a', label);
      link.href = queueUrl(key);
      if (key === selected) link.setAttribute('aria-current', 'page');
      return link;
    });
    for (const [index, link] of staticFilters.entries()) {
      const active = selected === (index === 0 ? null : 'manual');
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    filters.replaceChildren(...staticFilters, ...links);
    title.textContent = selected === 'manual' ? 'Triagem manual' : result.equipes[selected] || 'Atendimentos';
    const expanded = new Set(Array.from(tickets.querySelectorAll('[data-ticket-id][open]'), (item) => item.dataset.ticketId));
    tickets.replaceChildren(...result.atendimentos.map((ticket) => {
      const item = makeTicket(ticket, result.equipes);
      item.open = expanded.has(ticket.id);
      return item;
    }));
    for (const form of tickets.querySelectorAll('form[data-draft-key]')) {
      const draft = drafts.get(form.dataset.draftKey);
      if (!draft) continue;
      for (const [name, value] of Object.entries(draft)) form.elements.namedItem(name).value = value;
      form.closest('details').open = true;
      form.closest('.ticket').open = true;
    }
    status.hidden = result.atendimentos.length > 0;
    status.textContent = 'Nenhum atendimento nesta fila.';
    pagination.hidden = page === 1 && !result.temMais;
    document.querySelector('#page-number').textContent = 'Página ' + page;
    const previous = document.querySelector('#previous');
    previous.hidden = page === 1;
    previous.href = queueUrl(selected, page - 1);
    const next = document.querySelector('#next');
    next.hidden = !result.temMais;
    next.href = queueUrl(selected, page + 1);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener('click', load);
await load();
