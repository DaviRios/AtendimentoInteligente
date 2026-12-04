const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  dateStyle: 'short',
  timeStyle: 'short',
});

export function showTime(element, isoDate) {
  element.dateTime = isoDate;
  element.textContent = dateFormat.format(new Date(isoDate));
}

export async function requestJson(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.erro || 'Não foi possível concluir a solicitação.');
  }
  return data;
}
