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
  let vista = "venta";
  let visibles = [], solo = false, fijo = null;
  $.fx.off = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // El reloj usa la fecha y hora locales del dispositivo.
  function reloj(){
    const hoy = new Date();
    $('time').attr('datetime',hoy.toISOString()).text(hoy.toLocaleString('es-MX'));
  }
  reloj();
  setInterval(reloj,1000);

  // Formateamos los valores para la tabla en pantalla.
  function fila(d){
    return [d.nombre,d.zona,d.item,dinero(d.venta),dinero(d.meta),
      logro(d.venta,d.meta),d.stock+' / '+d.min,d.falta];
  }
  function mostrar(d){
    $('#info').text(d ? d.nombre+' · '+d.item+' · Meta '+dinero(d.meta)+
      ' · Stock '+d.stock+' · Reponer '+d.falta : guia);
    $('tbody tr').removeClass('activo').eq(visibles.indexOf(d)).toggleClass('activo',!!d);
  }

  // Escoger la magnitud evita comparar pesos con unidades o porcentajes.
  function valor(d){
    return vista==='logro' ? 100*d.venta/d.meta : d[vista];
  }
  function etiqueta(d){
    if(vista==='venta') return dinero(d.venta);
    if(vista==='stock') return d.stock+' uds.';
    return logro(d.venta,d.meta);
  }
  // El detalle traduce el indicador en una decisión para la sucursal.
  function accion(d){
    const caja = $('#accion').stop(true,true);
    if(!d){ caja.slideUp(240); return; }
    const saldo = d.venta-d.meta;
    const meta = saldo>=0 ? 'Meta alcanzada' : 'Faltan '+dinero(-saldo)+' para la meta';
    const stock = d.falta ? 'Reponer '+d.falta+' unidades' : 'Inventario suficiente';
    caja.text(d.nombre+' · '+d.zona+' — '+meta+' · '+stock).hide().slideDown(380);
  }
  function actualizar(){
    // Combinamos los tres criterios antes de calcular los indicadores.
    const palabras = normal($('#q').val().trim()).split(/\s+/);
    const z = $('#zona').val();
    visibles = datos.filter(d => palabras.every(p => normal(d.nombre+' '+d.item).includes(p)) &&
      (!z || d.zona===z) && (!solo || d.falta>0));
    fijo = null;
    $('#accion').stop(true,true).hide();
    const titulos = {venta:'Ventas por producto · MXN',stock:'Existencias · unidades',
      logro:'Cumplimiento por empleado · % de la meta'};
    $('#titulo').text(titulos[vista]);
    const leyendas = {venta:'Importes en pesos mexicanos',stock:'Naranja · por debajo del mínimo',
      logro:'Naranja · cumplimiento menor al 100 %'};
    $('#leyenda').text(leyendas[vista]+' · Registros: '+visibles.length);
    const detalle = {venta:'Ventas y metas',stock:'Existencias y reposición',
      logro:'Desempeño individual'};
    $('#detalle').prev('h2').text(detalle[vista]);
    $('#barras').attr('class',vista);
    const suma = campo => visibles.reduce((s,d) => s+d[campo],0);
    const tarjetas = [['Ventas · MXN',dinero(suma('venta'))],['Inventario · uds.',suma('stock')],
      ['Cumplimiento',logro(suma('venta'),suma('meta'))],['Por reponer · uds.',suma('falta')]];
    $('#kpi').html(tarjetas.map(([t,v]) => '<div>'+t+'<b>'+v+'</b></div>').join(''));
    // Las tarjetas ofrecen un segundo acceso a las mismas vistas del gráfico.
    $('#kpi div').each(function(i){
      const clave = ['venta','stock','logro','stock'][i];
      $(this).attr({role:'button',tabindex:0}).css('cursor','pointer')
        .on('click',()=> {
          // Por reponer lleva directamente a las filas que requieren compra.
          if(i===3){ solo = true; $('#alerta').attr('aria-pressed','true'); }
          const tab = $('#vistas [data-v='+clave+']');
          tab.trigger('click').trigger('focus');
          document.getElementById('vistas').scrollIntoView({block:'nearest'});
        }).on('keydown',e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();$(e.currentTarget).trigger('click');}
        });
    });
    $('#barras i').stop(true,true);
    $('#barras,tbody').empty();
    $('#info').text(visibles.length ? guia : 'Sin coincidencias. Prueba con otro filtro.');
    $('#csv,#repetir').prop('disabled',!visibles.length);
    if(!visibles.length) $('tbody').append('<tr><td colspan="8">Sin resultados</td></tr>');

    // Las barras se escalan respecto del valor máximo del conjunto visible.
    const max = Math.max(1,...visibles.map(valor));
    visibles.forEach(d => {
      const tr = $('<tr>').appendTo('tbody');
      fila(d).forEach(v => $('<td>').text(v).appendTo(tr));
      tr.children().last().toggleClass('falta',d.falta>0);
      const btn = $('<button type="button" class="barra" aria-pressed="false">').text(vista==='logro'?d.nombre:d.item)
        .append($('<i>'),$('<span>').text(etiqueta(d)))
        .appendTo('#barras');

      // Las barras crecen en secuencia. Naranja señala una desviación.
      const riesgo = vista==='stock' ? d.falta>0 : vista==='logro' && d.venta<d.meta;
      btn.find('i').toggleClass('riesgo',riesgo).css('width',0)
        .delay($.fx.off ? 0 : btn.index()*65).animate({width:100*valor(d)/max+'%'},650);

      // Hover y foco previsualizan. El clic fija o libera la selección.
      // El efecto hover se activa con el puntero o con el foco del teclado.
      const entrar = () => { btn.addClass('activo'); mostrar(d); };
      const salir = () => { btn.removeClass('activo'); mostrar(fijo); };
      btn.on('mouseenter focus',entrar).on('mouseleave blur',salir).on('click',()=>{
        fijo = fijo===d ? null : d;
        $('.barra').attr('aria-pressed','false');
        btn.attr('aria-pressed',String(!!fijo));
        mostrar(fijo);
        accion(fijo);
      });
    });
    // Cancelamos animaciones anteriores para evitar retrasos al escribir.
    $('#barras,#kpi,tbody').stop(true,true).hide().fadeIn(520);
  }

  // Cambiar de vista conserva los filtros y vuelve a dibujar el gráfico.
  $('[data-v]').on('click',function(){
    vista = this.dataset.v;
    $('[data-v]').attr('aria-pressed','false');
    $(this).attr('aria-pressed','true');
    actualizar();
  });
  // Al repetir el efecto se recupera el producto seleccionado y su recomendación.
  $('#repetir').on('click',()=>{
    const elegido = fijo;
    actualizar();
    if(elegido) $('.barra').eq(visibles.indexOf(elegido)).trigger('click');
  });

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
    $('#detalle').stop(true,true).show().scrollLeft(0);
    $('#ver').attr('aria-expanded','true').text('Ocultar tabla −');
    vista = 'venta';
    $('[data-v]').attr('aria-pressed','false').first().attr('aria-pressed','true');
    solo = false;
    $('#alerta').attr('aria-pressed','false');
    actualizar();
  });
  $(document).on('keydown',e=>{
    if(e.key==='Escape') $('#reset').trigger('click');
    if(e.key==='/' && e.target.id!=='q'){ e.preventDefault(); $('#q').trigger('focus'); }
  });
  // El botón informa si la tabla queda visible al terminar el efecto.
  $('#ver').on('click',function(){
    const abrir = $('#detalle').stop(true,true).is(':hidden');
    $('#detalle').slideToggle(560);
    $(this).attr('aria-expanded',String(abrir)).text(abrir?'Ocultar tabla −':'Mostrar tabla +');
  });

  // Exportamos únicamente las filas filtradas. Se conserva el orden de la tabla.
  $('#csv').on('click',()=>{
    // Los importes son numéricos. Separar stock y mínimo evita fechas en Excel.
    const cabecera = ['Empleado','Sucursal','Producto','Ventas MXN','Meta MXN',
      'Logro','Existencias','Mínimo','Reponer'];
    const filas = [cabecera,...visibles.map(d=>[d.nombre,d.zona,d.item,d.venta,
      d.meta,logro(d.venta,d.meta),d.stock,d.min,d.falta])];
    const csv = filas.map(r=>r.map(v=>'"'+v+'"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    a.download = 'nexo.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
  actualizar();
});
