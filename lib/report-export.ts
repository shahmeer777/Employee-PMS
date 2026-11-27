import type {Report} from "./report-data";

export async function exportExcel(title:string, report:Report, scope:string) {
  const ExcelJS=await import("exceljs");
  const book=new ExcelJS.Workbook();
  const sheet=book.addWorksheet("Report");
  sheet.addRow([title]);sheet.addRow([scope]);sheet.addRow([]);sheet.addRow(report.columns);
  report.rows.forEach(row=>{
    const excelRow=sheet.addRow(row);
    row.forEach((value,i)=>{
      if(typeof value==="string" && /^-?[\d,.]+%$/.test(value)){
        const cell=excelRow.getCell(i+1);
        cell.value=Number(value.slice(0,-1).replaceAll(",",""))/100;
        cell.numFmt="0.0%";
      }
    });
  });
  sheet.getRow(1).font={name:"Calibri",bold:true,size:16,color:{argb:"FF183D67"}};
  sheet.getRow(4).eachCell(cell=>{cell.font={name:"Calibri",bold:true,color:{argb:"FFFFFFFF"}};cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF193B66"}}});
  sheet.columns.forEach((column,i)=>{
    const widest=report.rows.reduce((length,row)=>Math.max(length,String(row[i]??"").length),Math.max(report.columns[i]?.length || 0,10));
    column.width=Math.min(48,widest+3);
  });
  sheet.views=[{state:"frozen",ySplit:4}];
  const bytes=await book.xlsx.writeBuffer();
  const blob=new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=title+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function exportPdf(title:string,report:Report,scope:string) {
  const {jsPDF}=await import("jspdf");
  const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
  const width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight(),left=12;
  const unit=(width-2*left)/report.columns.length;
  let y=0;
  const pageHeader=()=>{
    doc.setFont("helvetica","bold");doc.setTextColor(32,57,87);doc.setFontSize(17);doc.text(title,left,16);
    doc.setFont("helvetica","normal");doc.setFontSize(9);doc.text("ENGRO HOLDINGS  |  "+scope,left,23,{maxWidth:width-2*left});
    y=32;doc.setFillColor(28,61,101);doc.rect(left,y,width-2*left,9,"F");doc.setTextColor(255);doc.setFontSize(8);
    report.columns.forEach((col,i)=>doc.text(col,left+i*unit+1.5,y+5.8,{maxWidth:unit-3}));y+=10;
  };
  pageHeader();
  for(const row of report.rows){
    const lines=row.map(v=>doc.splitTextToSize(String(v??"—"),unit-4) as string[]);
    const rowHeight=Math.max(8,Math.max(...lines.map(l=>l.length))*3.5+4);
    if(y+rowHeight>height-13){doc.addPage();pageHeader();}
    doc.setTextColor(31,52,75);doc.setFontSize(8);
    lines.forEach((v,i)=>doc.text(v,left+i*unit+1.5,y+4));y+=rowHeight;doc.setDrawColor(224,229,235);doc.line(left,y,width-left,y);
  }
  const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setTextColor(96,110,125);doc.setFontSize(8);doc.text(i+" / "+pages,width-left,height-6,{align:"right"})}
  doc.save(title+".pdf");
}
