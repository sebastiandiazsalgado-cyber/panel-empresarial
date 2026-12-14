'use strict';
$(() => {
  // Cada empleado gestiona un producto distinto. Los importes están en MXN.
  const datos = [
    ['Ana','Toluca','Monitor',54000,50000,8,15],
    ['Luis','Metepec','Teclado',42000,45000,32,20],
    ['Sara','Toluca','Cámara',36500,40000,12,18],
    ['Iván','Metepec','Audífonos',31000,30000,27,25],
    ['Eva','Toluca','Ratón',25000,25000,19,19],
    ['Raúl','Metepec','Cable',18500,20000,10,24]
  ].map(([nombre,zona,item,venta,meta,stock,min]) =>
    ({nombre,zona,item,venta,meta,stock,min,falta:Math.max(0,min-stock)}));

  const dinero = n => '$'+n.toLocaleString('es-MX');
  const logro = (v,m) => m ? (100*v/m).toFixed(1)+'%' : '—';
  const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const guia = 'Pasa el cursor o toca una barra para consultar la meta y el inventario.';
  let visibles = [], solo = false, fijo = null;
  $.fx.off = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // El reloj usa la fecha y hora locales del dispositivo.
  function reloj(){ $('time').text(new Date().toLocaleString('es-MX')); }
  reloj();
  setInterval(reloj,1000);

  // La misma fila alimenta tanto la tabla como la descarga.
  function fila(d){
    return [d.nombre,d.zona,d.item,dinero(d.venta),dinero(d.meta),
      logro(d.venta,d.meta),d.stock+' / '+d.min,d.falta];
  }
  function mostrar(d){
    $('#info').text(d ? d.nombre+' · '+d.item+' · Meta '+dinero(d.meta)+
      ' · Stock '+d.stock+' · Reponer '+d.falta : guia);
    $('tbody tr').removeClass('activo').eq(visibles.indexOf(d)).toggleClass('activo',!!d);
  }

  function actualizar(){
    // Combinamos los tres criterios antes de calcular los indicadores.
    const q = normal($('#q').val().trim()), z = $('#zona').val();
    visibles = datos.filter(d => normal(d.nombre+' '+d.item).includes(q) &&
      (!z || d.zona===z) && (!solo || d.falta>0));
    fijo = null;
    const suma = campo => visibles.reduce((s,d) => s+d[campo],0);
    const tarjetas = [['Ventas · MXN',dinero(suma('venta'))],['Inventario · uds.',suma('stock')],
      ['Cumplimiento',logro(suma('venta'),suma('meta'))],['Por reponer · uds.',suma('falta')]];
    $('#kpi').html(tarjetas.map(([t,v]) => '<div>'+t+'<b>'+v+'</b></div>').join(''));
    $('#barras,tbody').empty();
    $('#info').text(visibles.length ? guia : 'Sin coincidencias. Prueba con otro filtro.');
    $('#csv').prop('disabled',!visibles.length);

    // Las barras se escalan respecto de la venta mayor del conjunto visible.
    const max = Math.max(1,...visibles.map(d=>d.venta));
    visibles.forEach(d => {
      const tr = $('<tr>').appendTo('tbody');
      fila(d).forEach(v => $('<td>').text(v).appendTo(tr));
      tr.children().last().toggleClass('falta',d.falta>0);
      const btn = $('<button class="barra" aria-pressed="false">').text(d.item)
        .append($('<i>').css('width',100*d.venta/max+'%'),$('<span>').text(dinero(d.venta)))
        .appendTo('#barras');

      // Hover y foco previsualizan. El clic fija o libera la selección.
      const entrar = () => { btn.addClass('activo'); mostrar(d); };
      const salir = () => { btn.removeClass('activo'); mostrar(fijo); };
      btn.hover(entrar,salir).on('focus',entrar).on('blur',salir).on('click',()=>{
        fijo = fijo===d ? null : d;
        $('.barra').attr('aria-pressed','false');
        btn.attr('aria-pressed',String(!!fijo));
        mostrar(fijo);
      });
    });
    // Cancelamos animaciones anteriores para evitar retrasos al escribir.
    $('#barras,#kpi').stop(true,true).hide().fadeIn(250);
  }

  // Input cubre pegado y teclado móvil. Keyup permite elegir el primer resultado.
  $('#q').on('input',actualizar).on('keyup',e=>{
    if(e.key==='Enter') $('.barra').first().trigger('focus').trigger('click');
  });
  $('#zona').on('change',actualizar);
  $('#alerta').on('click',function(){
    solo = !solo;
    $(this).attr('aria-pressed',String(solo));
    actualizar();
  });
  $('#reset').on('click',()=>{
    $('#q,#zona').val('');
    solo = false;
    $('#alerta').attr('aria-pressed','false');
    actualizar();
  });
  $(document).on('keydown',e=>{
    if(e.key==='Escape') $('#reset').trigger('click');
    if(e.key==='/' && e.target.id!=='q'){ e.preventDefault(); $('#q').focus(); }
  });
  // El botón informa si la tabla queda visible al terminar el efecto.
  $('#ver').on('click',function(){
    const abrir = $('#detalle').stop(true,true).is(':hidden');
    $('#detalle').slideToggle(300);
    $(this).attr('aria-expanded',String(abrir)).text(abrir?'Ocultar tabla −':'Mostrar tabla +');
  });

  // Exportamos únicamente las filas filtradas. Las comillas protegen los importes.
  $('#csv').on('click',()=>{
    const filas = [$('th').map((_,t)=>t.textContent).get(),...visibles.map(fila)];
    const csv = filas.map(r=>r.map(v=>'"'+v+'"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    a.download = 'nexo.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
  actualizar();
});
