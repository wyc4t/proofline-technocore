// Progressive enhancement: both examples and downloads work without this script.
const sessionPanels=Array.from(document.querySelectorAll('.session-panel'));
const sessionLinks=Array.from(document.querySelectorAll('.session-picker a'));
function selectSessionExample(){
  const requested=location.hash.slice(1);
  const active=sessionPanels.some(panel=>panel.id===requested)?requested:'settled';
  for(const panel of sessionPanels)panel.hidden=panel.id!==active;
  for(const link of sessionLinks){
    if(link.getAttribute('href')==='#'+active)link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',selectSessionExample);
selectSessionExample();
