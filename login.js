const $ = id => document.getElementById(id);

const load = () => {
  try { return JSON.parse(localStorage.getItem('updraftUsers')) || {}; }
  catch { return {}; }
};

function showBoard() {
  $('board').textContent = '';
  Object.entries(load())
    .sort((a, b) => b[1].best - a[1].best)
    .slice(0, 5)
    .forEach(([name, u]) => {
      const li = document.createElement('li');
      li.textContent = name + ': ' + u.best;
      $('board').appendChild(li);
    });
}

function login() {
  const name = $('name').value.trim();
  if (!name) return;
  localStorage.setItem('updraftPlayer', name);
  location.href = 'game.html';
}

$('enter').onclick = login;
$('name').addEventListener('keydown', e => {
  if (e.key === 'Enter') login();
});
showBoard();
