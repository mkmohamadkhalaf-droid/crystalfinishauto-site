document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-service]');
  if (link) document.querySelector('[name=service]').value = link.dataset.service;
});
document.getElementById('quote-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const lines = ['Quote request', 'Name: ' + f.get('name'), 'Service: ' + f.get('service'), 'Vehicle/address: ' + f.get('where')];
  if (f.get('notes')) lines.push('Notes: ' + f.get('notes'));
  location.href = 'sms:+19059605230?&body=' + encodeURIComponent(lines.join('\n'));
  document.getElementById('hint').hidden = false;
});
