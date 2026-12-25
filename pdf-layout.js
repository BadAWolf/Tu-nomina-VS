/* Shared print identity. All values come from the existing calculator results. */
(function () {
  'use strict';
  const C = {
    ORO:[33,99,79], ORO2:[40,118,92], ORObg:[238,246,237], OROline:[185,212,180],
    TXT:[33,62,51], TXT2:[61,85,74], MUT:[89,107,96],
    VER:[33,99,79], ROJ:[165,56,56], AZU:[50,98,134],
    LIN:[223,229,221], SURF:[247,248,245]
  };
  function clean(value) {
    return String(value).replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u202f|\u00a0/g, ' ')
      .replace(/\u2713/g, '').replace(/\u2192/g, '>');
  }
  // Amounts as printed on a payslip: no plus sign and a dot for thousands.
  function amount(value) {
    return clean(value).replace(/^\+(?=\d)/, '').replace(/(\d)(?=\d{3},\d{2} €)/, '$1.');
  }
  function heading(value) {
    const text = clean(value);
    return text === text.toUpperCase() ? text.charAt(0) + text.slice(1).toLowerCase() : text;
  }
  // Optional partner. Nothing is printed unless a page provides {name, phone, email, web, logo, qr}.
  function image(doc, data, x, y, w, h) {
    try {
      const size = doc.getImageProperties(data), scale = Math.min(w / size.width, h / size.height);
      doc.addImage(data, x + (w - size.width * scale) / 2, y + (h - size.height * scale) / 2, size.width * scale, size.height * scale);
      return true;
    } catch (_) { return false; }
  }
  function logo(doc, x, y, size) {
    const s = size / 64;
    doc.setFillColor(...C.ORO); doc.roundedRect(x,y,size,size,size*.22,size*.22,'F');
    function line(points, color, width, closed) {
      doc.setDrawColor(...color); doc.setLineWidth(width*s); doc.setLineCap('round'); doc.setLineJoin('round');
      doc.lines(points.slice(1).map((p,i)=>[(p[0]-points[i][0])*s,(p[1]-points[i][1])*s]),x+points[0][0]*s,y+points[0][1]*s,[1,1],'S',closed);
    }
    line([[32,10],[51,17],[49,36],[42,47],[32,54],[22,47],[15,36],[13,17]], [247,246,242],3,true);
    line([[25,23],[39,23]], [247,246,242],3,false);
    line([[25,29],[33,29]], [247,246,242],3,false);
    line([[24,37],[30,43],[41,32]], [197,223,185],3.5,false);
  }
  function create(options) {
    const doc = new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
    const W=210, M=18, A=W-2*M, bottom=265;
    const PALE=[213,230,208],sponsor=options.sponsor?.name?options.sponsor:null;
    let y=0,notesInCalendar=false;
    doc.setProperties({title:clean(options.title)+' - Calculadora Vigilante',author:'Calculadora Vigilante',creator:'calculadoravigilante.com',subject:'Estimación orientativa'});
    function font(size, weight='normal', color=C.TXT) {
      doc.setFont('helvetica',weight); doc.setFontSize(size); doc.setTextColor(...color);
    }
    function header(title, continuation, compact=false) {
      doc.setFillColor(...C.ORO); doc.rect(0,0,W,33,'F');
      doc.setFillColor(197,223,185); doc.rect(0,33,W,1.4,'F');
      logo(doc,M-2,8.5,17);
      font(16,'bold',[255,255,255]); doc.text('Calculadora Vigilante',M+18,16.5);
      font(9.5,'normal',PALE); doc.text('Tu trabajo cuenta. Tu nómina clara.',M+18,22.5);
      if(sponsor){
        font(8,'normal',PALE); doc.text('Con la colaboración de',W-M-46,18.5,{align:'right'});
        doc.setFillColor(255,255,255); doc.roundedRect(W-M-43,9,43,16,2,2,'F');
        if(!sponsor.logo||!image(doc,sponsor.logo,W-M-41,10.5,39,13)){
          font(10,'bold');doc.text(doc.splitTextToSize(clean(sponsor.name),39).slice(0,2),W-M-21.5,17,{align:'center'});
        }
      } else {
        font(9,'normal',PALE); doc.text(options.date,W-M,16.5,{align:'right'});
        doc.text('calculadoravigilante.com',W-M,22.5,{align:'right'});
      }
      font(compact?15:19,'bold');
      const lines=doc.splitTextToSize(clean(title),A);
      doc.text(lines,M,compact?43:47); y=(compact?43:47)+(lines.length-1)*8+(compact?7:9);
      if(continuation) {font(8,'normal',C.MUT);doc.text('Continuación del desglose',M,y);y+=8;}
    }
    function ensure(height) {
      if(y+height>bottom) {doc.addPage();header(options.title,true);}
    }
    function section(text) {
      ensure(20);font(12,'bold',C.ORO);doc.text(heading(text),M,y);y+=3;
      doc.setDrawColor(...C.LIN);doc.setLineWidth(.3);doc.line(M,y,W-M,y);y+=6;
    }
    function sponsorBox(top){
      doc.setFillColor(...C.ORObg);doc.setDrawColor(...C.OROline);doc.setLineWidth(.3);doc.roundedRect(M,top,A,15,3,3,'FD');
      font(11,'bold',C.ORO);doc.text(doc.splitTextToSize('¿Algo no te cuadra? Habla con '+clean(sponsor.name),A-28)[0],M+6,top+6.3);
      font(9,'normal',C.TXT2);doc.text(doc.splitTextToSize(clean([sponsor.phone,sponsor.email,sponsor.web].filter(Boolean).join('  ·  ')),A-28)[0]||'',M+6,top+11.5);
      if(sponsor.qr)image(doc,sponsor.qr,W-M-15,top+1.5,12,12);
    }
    function monthTable(){
      if(!options.monthly?.length)return;
      const ends=[M+52,M+64,M+91.5,M+119,M+146.5,W-M];
      function tableHead(continued){
        section('Importes por mes'+(continued?' (continuación)':''));
        font(7.5,'normal',C.MUT);doc.text('Solo los días de baja indicados; sueldo trabajado y extras aparte.',M,y);y+=7;
        if(options.projection){font(7.5,'bold',C.AZU);doc.text('Proyección: también fuera de 2026 se mantienen las tablas y cotizaciones de 2026.',M,y);y+=7;}
        doc.setFillColor(...C.ORObg);doc.rect(M,y-4,A,8,'F');font(8,'bold',C.ORO);
        ['Mes / periodo','Días','Bruto','Seg. Social','IRPF','Neto'].forEach((label,i)=>doc.text(label,i?ends[i]:M+2,y,{align:i?'right':'left'}));y+=9;
      }
      ensure(53);tableHead(false);
      options.monthly.forEach(row=>{
        if(y+15>bottom){doc.addPage();header(options.title,true);tableHead(true);}
        font(9,'bold',C.TXT2);doc.text(clean(row.label),M+2,y);
        font(7,'normal',C.MUT);doc.text(clean(row.period),M+2,y+4.5);
        [row.days,row.gross,row.ss,row.irpf,row.net].forEach((value,i)=>{
          font(8.5,i===4?'bold':'normal',i===4?C.ORO:i===2||i===3?C.ROJ:C.TXT2);
          doc.text(amount(value),ends[i+1],y+1,{align:'right'});
        });
        doc.setDrawColor(...C.LIN);doc.line(M,y+8,W-M,y+8);y+=14;
      });
      y+=5;
    }
    function calendarSheet() {
      header('Tu cuadrante y tu nómina',false,true);
      y=options.calendar(doc,y,M,A,W,C);
      const gap=10,width=(A-gap)/2,start=y,limit=bottom-27-(sponsor?16:0);
      const shortLabels={'Categoría profesional':'Categoría','Tipo de jornada':'Jornada','Años de antigüedad':'Antigüedad','Horas del cuadrante (incluye vacaciones)':'Horas con vacaciones','Vacaciones disfrutadas':'Vacaciones','Jornada computable del mes':'Jornada computable','Pagas extra prorrateadas':'Pagas prorrateadas','Retención IRPF aplicada':'IRPF'};
      function title(text){return {heading:heading(text),height:7};}
      function row(item){
        item={...item,label:String(item.label).replace('Plus fin de semana y festivos','Fin de semana y festivos').replace('Pluses de noches y festivos en vacaciones','Pluses en vacaciones')};
        font(9,'bold');const value=amount(item.value),valueWidth=Math.min(32,doc.getTextWidth(value)+.5);
        const values=doc.splitTextToSize(value,valueWidth);
        font(9,item.total?'bold':'normal');
        const lines=doc.splitTextToSize(clean(item.label),width-valueWidth-2);
        return {...item,lines,values,height:Math.max(lines.length,values.length)*4+(item.total?2.4:.85)};
      }
      function detail(key,value){
        font(8.5);const lines=doc.splitTextToSize(clean((shortLabels[key]||key)+': '+amount(value)),width);
        return {lines,detail:true,height:lines.length*3.5+1};
      }
      const columns=[[],[]];
      options.blocks.forEach((block,i)=>{
        const column=columns[Math.min(i,1)];if(block.title)column.push(title(block.title));
        block.rows.forEach(item=>column.push(row(item)));
      });
      // These amounts and rates already appear in the calendar totals or payroll rows.
      const repeated=new Set(['Horas del cuadrante (incluye vacaciones)','Horas trabajadas (sin vacaciones)','Horas trabajadas','Horas nocturnas','Horas fin de semana / festivo','Jornada computable del mes','Retención IRPF aplicada','Retención IRPF']);
      const details=[title('Datos del cálculo'),...Object.entries(options.data).filter(([key])=>!repeated.has(key)).map(([key,value])=>detail(key,value))];
      const height=items=>items.reduce((sum,item)=>sum+item.height,0);
      // Use the space under deductions for the inputs if they remain readable.
      const inlineDetails=start+height(columns[1])+5+height(details)<=limit;
      if(inlineDetails)columns[1].push({height:5},...details);
      if(options.notes?.length){
        const notes=[title('Alcance de la estimación'),...options.notes.map(note=>{
          font(8.5);const lines=doc.splitTextToSize(clean(note),width);
          return {lines,detail:true,height:lines.length*3.5+3};
        })];
        // A short note can use the free space under earnings on the same sheet.
        if(inlineDetails&&start+height(columns[0])+4+height(notes)<=limit){
          columns[0].push({height:4},...notes);notesInCalendar=true;
        }
      }
      const pages=[start,start];
      function drawColumn(items,column){
        let page=1,cy=start;const x=M+column*(width+gap);
        items.forEach(item=>{
          const pageLimit=page===1?limit:bottom;
          if(cy+item.height>pageLimit){
            page++;if(page>doc.getNumberOfPages()){doc.addPage();header('Tu cuadrante y tu nómina',true);}
            else doc.setPage(page);
            cy=66;
          }
          if(item.heading){font(11,'bold',C.ORO);doc.text(item.heading,x,cy);doc.setDrawColor(...C.LIN);doc.line(x,cy+2,x+width,cy+2);}
          else if(item.detail){font(8.5,'normal',C.TXT2);doc.text(item.lines,x,cy);}
          else if(item.lines){
            if(item.total){doc.setFillColor(...C.ORObg);doc.roundedRect(x-1.5,cy-3.7,width+3,5.6,1.2,1.2,'F');}
            font(9,item.total?'bold':'normal',C.TXT2);doc.text(item.lines,x,cy);
            font(9,'bold',item.negative?C.ROJ:item.exempt?C.AZU:C.TXT);doc.text(item.values,x+width,cy,{align:'right'});
          }
          cy+=item.height;
        });
        pages[column]=page===1?cy:limit;doc.setPage(1);
      }
      drawColumn(columns[0],0);drawColumn(columns[1],1);
      y=Math.max(...pages)+3;
      doc.setFillColor(...C.ORO);doc.roundedRect(M,y,A,21,3,3,'F');
      font(12,'bold',[255,255,255]);doc.text('Neto estimado a cobrar',M+6,y+9);
      font(9,'normal',PALE);doc.text('Según tu horario y los datos introducidos',M+6,y+15);
      font(27,'bold',[255,255,255]);doc.text(amount(options.net),W-M-6,y+14,{align:'right'});
      if(sponsor)sponsorBox(y+23.5);
      // Reserve the entire result box before any following explanatory notes.
      y+=28;
      if(inlineDetails&&options.notes?.length&&!notesInCalendar&&doc.getNumberOfPages()>1){
        // Overflow columns already occupy the continuation pages.
        doc.addPage();header(options.title,true);
      }
      if(!inlineDetails){
        doc.addPage();header('Datos de tu nómina');
        Object.entries(options.data).forEach(([key,value])=>{
          font(9,'normal',C.MUT);const left=doc.splitTextToSize(clean(key),65);
          font(9,'bold',C.TXT2);const right=doc.splitTextToSize(amount(value),A-76);
          const height=Math.max(left.length,right.length)*4.6+1;ensure(height);
          font(9,'normal',C.MUT);doc.text(left,M,y);font(9,'bold',C.TXT2);doc.text(right,M+76,y);y+=height;
        });
      }
    }
    if(options.calendar)calendarSheet();
    else {
    header(options.title);
    // The result stays together and is visible before the detail.
    doc.setFillColor(...C.ORO);doc.roundedRect(M,y,A,28,3,3,'F');
    font(13,'bold',[255,255,255]);doc.text(heading(options.netLabel),M+7,y+12);
    font(9.5,'normal',PALE);doc.text('Importe estimado según los datos introducidos',M+7,y+19);
    font(32,'bold',[255,255,255]);doc.text(amount(options.net),W-M-7,y+18.5,{align:'right'});y+=39;
    monthTable();
    section('Datos del cálculo');
    Object.entries(options.data).forEach(([key,value])=>{
      font(9,'normal',C.MUT);const left=doc.splitTextToSize(clean(key),65);
      font(9,'bold',C.TXT2);const right=doc.splitTextToSize(amount(value),A-76);
      const height=Math.max(left.length,right.length)*4.6+.9;
      ensure(height);font(9,'normal',C.MUT);doc.text(left,M,y);
      font(9,'bold',C.TXT2);doc.text(right,M+76,y);y+=height;
    });
    y+=5;
    options.blocks.forEach(block=>{
      if(block.title) section(block.title);
      block.rows.forEach(row=>{
        font(row.total?11:10,row.total?'bold':'normal');
        const lines=doc.splitTextToSize(clean(row.label),A-48);
        const height=Math.max(1,lines.length)*4.6+(row.total?5:1.5);
        ensure(height);
        if(row.total) {doc.setFillColor(...C.ORObg);doc.roundedRect(M-2,y-4.7,A+4,7,1.4,1.4,'F');}
        font(row.total?11:10,row.total?'bold':'normal',C.TXT2);doc.text(lines,M,y);
        font(row.total?11:10,'bold',row.negative?C.ROJ:row.exempt?C.AZU:C.TXT);
        doc.text(amount(row.value),W-M,y,{align:'right'});y+=height;
      });
      y+=5;
    });
    if(sponsor){ensure(20);sponsorBox(y-2);y+=20;}
    }
    if(options.notes?.length&&!notesInCalendar){
      section('Alcance de la estimación');
      options.notes.forEach(note=>{
        font(8,'normal',C.MUT);
        const lines=doc.splitTextToSize(clean(note),A);
        lines.forEach(line=>{ensure(4);font(8,'normal',C.MUT);doc.text(line,M,y);y+=4;});y+=3;
      });
    }
    const count=doc.getNumberOfPages();
    for(let page=1;page<=count;page++) {
      doc.setPage(page);doc.setDrawColor(...C.LIN);doc.setLineWidth(.3);doc.line(M,274,W-M,274);
      font(7,'normal',C.MUT);
      doc.text('Estimación orientativa. No sustituye la nómina oficial ni el asesoramiento laboral.',M,279);
      doc.textWithLink(options.auxiliar?'Convenio de servicios auxiliares 2024-2026 - Tablas revisadas en mayo de 2026.':'Convenio estatal de empresas de seguridad 2026-2030 - BOE de 18/04/2026.',M,283,{url:options.auxiliar?'https://www.boe.es/buscar/doc.php?id=BOE-A-2026-9577':'https://www.boe.es/buscar/doc.php?id=BOE-A-2026-8569'});
      font(7,'bold',C.ORO);doc.text('calculadoravigilante.com'+(sponsor?'  -  '+clean(options.date):''),M,289);
      font(7,'normal',C.MUT);doc.text(page+' / '+count,W-M,289,{align:'right'});
    }
    return doc;
  }
  window.VigilantePDF = Object.freeze({create});
})();
