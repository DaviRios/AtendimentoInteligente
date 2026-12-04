import { requestJson, showTime } from './shared.js';

const form = document.querySelector('#contact-form');
const submit = form.querySelector('button[type="submit"]');
const receipt = document.querySelector('#receipt');
const error = document.querySelector('#form-error');
let retry;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = new FormData(form);
  const body = JSON.stringify(Object.fromEntries(fields));
  if (retry?.body !== body) retry = { body, key: crypto.randomUUID() };
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  submit.textContent = 'Enviando…';
  error.hidden = true;
  try {
    const result = await requestJson('/api/atendimentos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': retry.key },
      body,
    });
    document.querySelector('#receipt-id').textContent = result.id;
    showTime(document.querySelector('#receipt-time'), result.recebidoEm);
    form.reset();
    form.hidden = true;
    receipt.hidden = false;
    receipt.querySelector('h3').focus();
    retry = undefined;
  } catch (cause) {
    error.textContent = cause instanceof TypeError
      ? 'A conexão foi interrompida. Tente enviar novamente.'
      : cause.message;
    error.hidden = false;
  } finally {
    submit.disabled = false;
    form.removeAttribute('aria-busy');
    submit.textContent = 'Enviar mensagem';
  }
});

document.querySelector('#another').addEventListener('click', () => {
  receipt.hidden = true;
  form.hidden = false;
  form.elements.nome.focus();
});

submit.disabled = false;
