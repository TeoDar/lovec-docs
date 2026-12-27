const vkclean = location.pathname.endsWith('/vkclean.html');
function openSupport() {
  TeosFeedback.open({
    product: vkclean ? 'vkclean' : 'lovec',
    platform: vkclean ? 'Extension' : 'Web',
    title: vkclean ? 'Чистый ВК · Поддержка' : undefined,
    address: 'teosdev@yandex.ru',
    origin:'https://teos-feedback.nikyl0777.workers.dev'
  });
}
if (window.TeosFeedback) {
  document.querySelector('.support').onclick = event => {
    event.preventDefault();
    openSupport();
  };
  if (vkclean) openSupport();
}
