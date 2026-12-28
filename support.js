const vkclean = location.pathname.endsWith('/vkclean.html');
const service = {origin:'https://teos-feedback.nikyl0777.workers.dev'};
function openSupport(section, issue, version, sections) {
  TeosFeedback.open({
    product: vkclean ? 'vkclean' : 'lovec',
    platform: vkclean ? 'Extension' : 'Web',
    title: vkclean ? 'Чистый ВК · Поддержка' : undefined,
    address: 'teosdev@yandex.ru',
    ...service,
    ...(sections ? {
      section, sections, version,
      topics: {
        ...(issue ? {[issue]:'Ошибка'} : {}),
        'Вопрос':'Вопрос', 'Ошибка':'Ошибка', 'Есть идея':'Предложение', 'Другое':'Другое'
      }
    } : {})
  });
}
if (window.TeosFeedback) {
  document.querySelector('.support').onclick = event => {
    event.preventDefault();
    openSupport();
  };
  if (vkclean && !window.openVkReport?.({...service, details:openSupport})) openSupport();
}
