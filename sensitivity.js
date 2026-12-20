export function sensitivityControl(menu) {
  const key='shortfuse.mouse';
  const label=document.createElement('label');
  label.className='sensitivity';
  label.innerHTML='Độ nhạy chuột <input type="range" min="10" max="300" step="5" value="100" aria-label="Độ nhạy chuột"><output></output>';
  menu.querySelector('button').before(label);
  const input=label.querySelector('input');
  try {input.value=localStorage.getItem(key)||100;} catch {}
  const update=()=>{label.querySelector('output').value=input.value+'%';};
  update();
  input.oninput=()=>{
    update();
    try {localStorage.setItem(key,input.value);} catch {}
  };
  return ()=>input.valueAsNumber/100;
}
