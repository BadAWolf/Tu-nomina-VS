const fs=require('node:fs'),path=require('node:path');
module.exports=function(w){
 for(const file of ['security.js','install.js','calculation-rules.js','auxiliar-engine.js','calculator-engine.js','calculator.js','paga-extra.js','quick-shifts.js','legal-navigation.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 // Las pruebas no dependen del día en que se ejecutan.
 const d=w.document;if(d.getElementById('n-anio')){d.getElementById('n-anio').value='2026';d.getElementById('b-inicio').value='2026-06-01';}
};
