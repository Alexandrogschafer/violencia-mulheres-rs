/* Menu do cabeçalho em telas estreitas: o botão abre e fecha a lista de páginas.
   Fecha também ao escolher um item, ao apertar Esc e ao clicar fora do cabeçalho. */
(function () {
  var header = document.querySelector('header.site');
  var botao = header && header.querySelector('.nav-toggle');
  var nav = header && header.querySelector('nav.site');
  if (!botao || !nav) return;

  header.classList.add('js-nav');
  botao.hidden = false;

  function definir(aberto) {
    header.classList.toggle('is-open', aberto);
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
  }
  function aberto() { return botao.getAttribute('aria-expanded') === 'true'; }

  botao.addEventListener('click', function () { definir(!aberto()); });

  nav.addEventListener('click', function (ev) {
    if (ev.target.closest('a')) definir(false);
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && aberto()) {
      definir(false);
      botao.focus();
    }
  });

  document.addEventListener('click', function (ev) {
    if (aberto() && !header.contains(ev.target)) definir(false);
  });

  // Ao voltar para a largura de desktop, o estado aberto não deve ficar preso.
  var mq = window.matchMedia('(min-width: 761px)');
  var aoMudar = function (e) { if (e.matches) definir(false); };
  if (mq.addEventListener) mq.addEventListener('change', aoMudar);
  else if (mq.addListener) mq.addListener(aoMudar);
})();
