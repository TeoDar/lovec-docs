(() => {
  'use strict';
  const css = new URL('teos-feedback.css', document.currentScript.src).href;
  const localOrigin = 'http://127.0.0.1:8787';
  let dialog;
  async function compress(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) throw Error();
    const image = await createImageBitmap(file);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for (const quality of [.86,.68,.48]) {
        const url = canvas.toDataURL('image/jpeg',quality);
        if (url.startsWith('data:image/jpeg;base64,') && url.length <= 1048576) return url;
      }
      throw Error();
    } finally { image.close(); }
  }

  function create({product,platform,version='',address,origin='',mode,send,copy,
                   title,topics,sections,section,onClose}) {
    const local = mode === 'local' || (!mode && location.origin === localOrigin);
    if (local) origin = localOrigin;
    const enabled = send ? ['local','smtp'].includes(mode) : local || origin.startsWith('https://');
    const host = document.createElement('div');
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `
      <link rel="stylesheet">
      <dialog aria-labelledby="title">
        <div class="top"><h2 id="title">Написать нам</h2><button class="close" aria-label="Закрыть">×</button></div>
        <form>
          <label>Тема<select name="topic">
            <option>Вопрос</option><option>Ошибка</option><option>Предложение</option>
            <option>Оплата</option><option>Другое</option>
          </select></label>
          <label>Сообщение<textarea name="message" rows="4" required maxlength="3000" placeholder="Чем мы можем помочь?"></textarea></label>
          <div class="picture">
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
            <img hidden alt="Прикреплённый скриншот">
            <button type="button" class="attach">+ Скриншот</button>
          </div>
          <label>Почта для ответа <span>· по желанию</span>
            <input type="email" name="email" autocomplete="email" maxlength="254" placeholder="name@example.ru">
          </label>
          <p class="note"></p>
          <p class="status" role="status"></p>
          <button class="send" type="submit">Отправить</button>
          <div class="fallback"><button type="button" class="copy">Скопировать текст</button></div>
        </form>
        <div class="done" hidden><p role="status"></p><button class="finish">Готово</button></div>
        <button type="button" class="address" title="Скопировать адрес"></button>
        <p class="copied" role="status"></p>
      </dialog>`;
    const q = s => root.querySelector(s);
    q('link').href = css;
    const d = q('dialog'), form = q('form'), status = q('.status'), submit = q('.send');
    const file = q('[type=file]'), attach = q('.attach'), image = q('img');
    if (title) q('#title').textContent = title;
    const topic = form.elements.topic;
    if (topics) {
      topic.replaceChildren();
      for (const [label,kind] of Object.entries(topics)) topic.add(new Option(label,kind));
    }
    const area = document.createElement('select');
    if (sections) {
      const field = document.createElement('label');
      field.append('Раздел',area);
      area.name = 'section';
      area.add(new Option('Не указывать',''));
      for (const [key,label] of Object.entries(sections)) area.add(new Option(label,label,false,key===section));
      topic.closest('label').after(field);
    }
    if (sections || topics) form.elements.message.maxLength = 2900;
    const meta = [product,platform,version].filter(Boolean).join(' · ');
    const fallback = q('.fallback');
    const localNote = 'Тестовый режим. Письмо сохранится на компьютере без отправки по почте.';
    q('.note').textContent = enabled
      ? (local ? localNote : 'Через Cloudflare и Яндекс отправим обращение, название продукта, платформу и версию.') + ' Не указывай пароли и коды.'
      : 'Прямая отправка пока недоступна. Скопируй текст и адрес для письма.';
    if (local) submit.textContent = 'Сохранить локально';
    submit.hidden = q('.picture').hidden = !enabled;
    fallback.hidden = enabled;
    q('.address').textContent = address;
    q('.address').setAttribute('aria-label','Скопировать адрес ' + address);
    q('.close').onclick = () => d.close();
    q('.finish').onclick = () => d.close();
    d.onclose = () => {
      q('.copied').textContent = '';
      onClose?.();
      if (!q('.done').hidden) {
        host.remove();
        dialog = null;
      }
    };
    d.onkeydown = e => e.stopPropagation();
    const clipboard = async text => {
      try {
        if (copy) await copy(text);
        else await navigator.clipboard.writeText(text);
        q('.copied').textContent = 'Скопировано';
      } catch {
        q('.copied').textContent = 'Выдели и скопируй вручную';
      }
    };
    q('.address').onclick = () => clipboard(address);
    const values = () => {
      const issue = topic.selectedOptions[0].text;
      const details = [area.value,issue === topic.value ? '' : issue].filter(Boolean).join(' · ');
      const text = form.elements.message.value.trim();
      return {product,platform,version,topic:topic.value,
        message:text && details ? details + '\n\n' + text : text,email:form.elements.email.value.trim()};
    };
    q('.copy').onclick = () => {
      if (!form.reportValidity()) return;
      const v = values();
      clipboard(['[' + meta + '] ' + v.topic,v.message,v.email].filter(Boolean).join('\n\n'));
    };
    function clearImage() {
      file.value = '';
      image.hidden = true;
      image.removeAttribute('src');
      attach.textContent = '+ Скриншот';
    }
    attach.onclick = () => image.hidden ? file.click() : clearImage();
    file.onchange = async () => {
      if (!file.files.length) return;
      attach.disabled = submit.disabled = true;
      status.textContent = '';
      try {
        image.src = await compress(file.files[0]);
        image.hidden = false;
        attach.textContent = 'Убрать скриншот';
      } catch {
        clearImage();
        status.textContent = 'Выбери PNG, JPEG или WebP до 12 МБ. Если файл не подходит, уменьши изображение.';
      } finally { attach.disabled = submit.disabled = false; }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (!enabled || submit.disabled) return;
      const data = values();
      if (!data.message) {
        status.textContent = 'Напиши сообщение.';
        form.elements.message.focus();
        return;
      }
      if (!image.hidden) data.screenshot = image.src.split(',')[1];
      for (const field of form.elements) field.disabled = true;
      const label = submit.textContent;
      submit.textContent = local ? 'Сохраняем…' : 'Отправляем…';
      status.textContent = '';
      try {
        const code = send ? await send(data) : (await fetch(origin + '/v1/feedback',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
          credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000)
        })).status;
        if (code === 201 || code === 204) {
          form.reset();
          clearImage();
          form.hidden = true;
          q('.done').hidden = false;
          q('.done p').textContent = code === 201 ? 'Письмо сохранено локально. Почта не отправлялась.' :
            (data.email ? 'Спасибо! Сообщение отправлено. Ответ придёт на указанную почту.' : 'Спасибо! Сообщение отправлено.');
          if (d.open) q('.finish').focus();
          return;
        }
        if (code === 429) {
          status.textContent = 'Лимит обращений исчерпан. Попробуй позже или напиши на почту.';
          fallback.hidden = false;
        }
        else if ([400,413,422].includes(code)) status.textContent = 'Проверь текст, адрес и размер скриншота.';
        else throw Error();
      } catch {
        status.textContent = local ? 'Нет подтверждения. Проверь локальный сервер.' : 'Отправку не удалось подтвердить. Текст сохранён в форме.';
        fallback.hidden = false;
      } finally {
        for (const field of form.elements) field.disabled = false;
        submit.textContent = label;
        if (status.textContent) status.scrollIntoView({block:'nearest'});
      }
    };
    document.body.append(host);
    return d;
  }
  window.TeosFeedback = {
    open(options) {
      dialog ||= create(options);
      if (!dialog.open) dialog.showModal();
    },
    close() {
      if (!dialog?.open) return false;
      dialog.close();
      return true;
    }
  };
})();
