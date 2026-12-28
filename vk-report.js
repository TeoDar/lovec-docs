// Runs only on the two support pages. Keep the GitHub Pages copy in sync.
(() => {
  'use strict';
  const sections = {
    feed:'Лента', wall:'Стена', clips:'Клипы', music:'Музыка', chats:'Сообщения', menu:'Меню',
  };
  const issues = ['Вижу рекламу', 'Пропала запись', 'Съехала страница', 'ВК тормозит', 'Функция не работает'];
  const address = 'teosdev@yandex.ru';

  window.openVkReport = ({origin, details, installedVersion}) => {
    if (!location.hash.startsWith('#report?')) return false;
    const params = new URLSearchParams(location.hash.slice('#report?'.length));
    history.replaceState(null, '', location.pathname);
    const v = installedVersion || params.get('v') || '';
    const version = /^\d{1,5}(?:\.\d{1,5}){0,3}$/.test(v) ? v : '';
    const local = origin === 'http://127.0.0.1:8787';
    const dialog = document.createElement('dialog');
    dialog.className = 'vk-report';
    dialog.setAttribute('aria-labelledby', 'vk-heading');
    dialog.innerHTML = `
      <div class="vk-title">Чистый ВК <span></span></div>
      <h1 id="vk-heading">Что случилось?</h1>
      <form>
        <fieldset aria-label="Проблема"></fieldset>
        <label>Раздел ВК<select name="section"><option value="">Не указывать</option></select></label>
        <div class="vk-preview" aria-live="polite"></div>
        <p class="vk-note"></p>
        <button class="vk-send" type="submit" disabled>Отправить</button>
        <p class="vk-status" role="status"></p>
        <div class="vk-fallback" hidden>
          <a>Написать на ${address}</a>
          <button type="button">Скопировать текст</button>
        </div>
        <button class="vk-details" type="button">Добавить подробности или скриншот</button>
      </form>
      <div class="vk-done" hidden role="status"><p></p><button type="button">Готово</button></div>`;
    const q = s => dialog.querySelector(s);
    const form = q('form'), area = q('select'), group = q('fieldset'), submit = q('.vk-send');
    const status = q('.vk-status'), fallback = q('.vk-fallback');
    const title = 'Чистый ВК' + (version ? ' ' + version : '');
    q('.vk-title span').textContent = version ? 'v' + version : '';
    for (const [key,label] of Object.entries(sections)) {
      area.add(new Option(label, key, false, params.get('section') === key));
    }
    for (const issue of issues) {
      const row = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'issue';
      radio.value = issue;
      radio.required = true;
      row.append(radio, issue);
      group.append(row);
    }
    const selected = () => group.querySelector(':checked')?.value;
    const message = () => [sections[area.value],selected()].filter(Boolean).join(' · ');
    const preview = () => title + ' · ' + message();
    const available = local || origin.startsWith('https://');
    q('.vk-note').textContent = local ? 'Тестовый режим. Сообщение сохранится на компьютере.' :
      available ? 'Отправим только указанную сводку об ошибке расширения через Cloudflare и Яндекс. Без адреса страницы, записей и переписки.' :
        'Прямая отправка отключена. Выберите проблему и напишите на почту.';
    if (local) submit.textContent = 'Сохранить локально';
    submit.hidden = !available;
    function update() {
      status.textContent = '';
      fallback.hidden = available || !selected();
      submit.disabled = !selected();
      q('.vk-preview').textContent = selected() ? preview() : 'Выберите проблему для предпросмотра';
      q('.vk-fallback a').href = 'mailto:' + address + '?subject=' + encodeURIComponent(title + ' · Ошибка') +
        '&body=' + encodeURIComponent(message());
    }
    form.onchange = update;
    update();
    q('.vk-fallback button').onclick = async () => {
      try {
        await navigator.clipboard.writeText(preview());
        status.textContent = 'Текст скопирован';
      } catch { status.textContent = 'Выделите и скопируйте сводку вручную.'; }
    };
    q('.vk-details').onclick = () => {
      dialog.close();
      dialog.remove();
      details(area.value, selected(), version, sections);
    };
    dialog.oncancel = event => {
      event.preventDefault();
      if (!group.disabled || form.hidden) window.close();
    };
    q('.vk-done button').onclick = () => window.close();
    form.onsubmit = async event => {
      event.preventDefault();
      if (!selected() || !available || submit.disabled) return;
      const data = {product:'vkclean', platform:'Extension', version, topic:'Ошибка', message:message(), email:''};
      const label = submit.textContent;
      group.disabled = area.disabled = submit.disabled = q('.vk-details').disabled = true;
      submit.textContent = local ? 'Сохраняем…' : 'Отправляем…';
      status.textContent = '';
      fallback.hidden = true;
      try {
        const response = await fetch(origin + '/v1/feedback', {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
          credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:AbortSignal.timeout(20000),
        });
        if (response.status === (local ? 201 : 204)) {
          form.hidden = true;
          q('#vk-heading').textContent = 'Спасибо!';
          q('.vk-done p').textContent = local ? 'Сообщение сохранено локально.' : 'Сообщение отправлено разработчику.';
          q('.vk-done').hidden = false;
          q('.vk-done button').focus();
          return;
        }
        if (response.status !== 429) throw Error();
        status.textContent = 'Лимит обращений исчерпан. Попробуйте позже или напишите на почту.';
      } catch {
        status.textContent = local ? 'Проверьте локальный сервер.' : 'Отправку не удалось подтвердить. Выбор сохранён.';
      }
      fallback.hidden = false;
      group.disabled = area.disabled = submit.disabled = q('.vk-details').disabled = false;
      submit.textContent = label;
    };
    document.body.append(dialog);
    dialog.showModal();
    return true;
  };
})();
