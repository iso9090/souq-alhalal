export const BRAND={ar:'مِلكك',en:'MELKAK',tagline:['بيع واشتري مباشرة','Buy and sell directly']};
export const FLAGS=Object.freeze({prototype:true,productionWrites:false,payments:false,analytics:false,auctions:false,messaging:false,purchaseRequests:false});
const field=(id,ar,en,type='text',options=[])=>({id,label:[ar,en],type,options});
const condition=()=>field('condition','الحالة','Condition','select',[['new','جديد','New'],['used','مستعمل','Used']]);
export const CATEGORIES=[
{id:'livestock',name:['الحلال','Livestock'],icon:'camel',fields:[field('type','نوع الحيوان','Animal type'),field('breed','السلالة','Breed'),field('age','العمر','Age'),field('gender','الجنس','Gender','select',[['female','أنثى','Female'],['male','ذكر','Male']]),field('color','اللون','Color'),field('health','الحالة الصحية','Health'),field('identifier','معرف الحيوان (اختياري)','Animal ID (optional)')]},
{id:'cars',name:['السيارات','Cars'],icon:'car',fields:[field('brand','الماركة','Brand'),field('model','الموديل','Model'),field('year','السنة','Year','number'),field('mileage','الكيلومترات','Mileage','number'),field('fuel','نوع الوقود','Fuel','select',[['petrol','بنزين','Petrol'],['diesel','ديزل','Diesel'],['electric','كهرباء','Electric'],['hybrid','هجين','Hybrid']]),field('transmission','ناقل الحركة','Transmission','select',[['auto','أوتوماتيك','Automatic'],['manual','يدوي','Manual']]),condition(),field('color','اللون','Color')]},
{id:'phones',name:['الجوالات','Phones'],icon:'phone',fields:[field('brand','الشركة','Brand'),field('model','الموديل','Model'),field('capacity','السعة','Capacity'),condition(),field('color','اللون','Color')]},
{id:'computers',name:['الكمبيوتر والإلكترونيات','Computers & electronics'],icon:'computer',fields:[field('type','النوع','Type'),field('brand','الشركة','Brand'),field('model','الموديل','Model'),field('specs','المواصفات','Specifications'),condition()]},
{id:'appliances',name:['الأجهزة المنزلية','Home appliances'],icon:'appliance',fields:[field('type','نوع الجهاز','Appliance type'),field('brand','الشركة','Brand'),condition(),field('age','العمر التقريبي','Approximate age')]},
{id:'furniture',name:['الأثاث والمنزل','Furniture & home'],icon:'sofa',fields:[field('type','النوع','Type'),condition(),field('material','المادة (اختياري)','Material (optional)'),field('color','اللون (اختياري)','Color (optional)')]},
{id:'tools',name:['المعدات والأدوات','Equipment & tools'],icon:'tool',fields:[field('type','النوع','Type'),field('brand','الشركة','Brand'),condition()]},
{id:'sports',name:['الرياضة والهوايات','Sports & hobbies'],icon:'bike',fields:[field('type','النوع','Type'),condition()]},
{id:'children',name:['مستلزمات الأطفال','Baby & kids'],icon:'baby',fields:[field('type','النوع','Type'),field('suitableAge','العمر المناسب (اختياري)','Suitable age (optional)'),condition()]},
{id:'jobs',name:['الوظائف والبحث عن عمل','Jobs & Careers'],icon:'computer',fields:[field('jobType','نوع الإعلان','Advertisement type','select',[['seeker','أبحث عن عمل','Job Seeker'],['vacancy','مطلوب موظف','Job Vacancy']]),field('profession','التخصص المهني','Professional category','select',[['administration','الإدارة والمحاسبة','Administration and accounting'],['sales','المبيعات والتسويق','Sales and marketing'],['technology','الهندسة والتكنولوجيا','Engineering and technology'],['agriculture','الزراعة والثروة الحيوانية','Agriculture and livestock'],['hospitality','المطاعم والفنادق','Restaurants and hotels'],['transport','السائقون والنقل','Drivers and transportation'],['technical','العمال والفنيون','Workers and technicians'],['education','التعليم والرعاية الصحية','Education and healthcare'],['other','وظائف أخرى','Other jobs']]),field('company','اسم الشركة (اختياري)','Company name (optional)')]},
{id:'other',name:['أقسام أخرى','Other categories'],icon:'grid',fields:[field('type','نوع السلعة','Item type'),condition()]}
];
// Dropdown, quick selection and form collection share the same draft transition.
export function selectDraftCategory(draft,id){
 const schema=CATEGORIES.find(c=>c.id===id);
 if(!schema)throw Object.assign(new Error('CATEGORY'),{code:'CATEGORY'});
 if(draft.category===id)return;
 draft.category=id;
 if(id==='jobs')draft.price=0;
 draft.attributes=Object.fromEntries(Object.entries(draft.attributes||{}).filter(([key,value])=>{
  const field=schema.fields.find(f=>f.id===key);
  return field&&typeof value==='string'&&value.length<=300&&(!field.options.length||!value||field.options.some(o=>o[0]===value));
 }));
}
export const EXTRA_COUNTRIES={
SA:{name:'المملكة العربية السعودية',english:'Saudi Arabia',currency:'SAR',dial:'966',regions:{'الرياض':['الرياض','الخرج'],'مكة المكرمة':['جدة','مكة المكرمة','الطائف'],'الشرقية':['الدمام','الخبر','الأحساء'],'المدينة المنورة':['المدينة المنورة'],'عسير':['أبها','خميس مشيط']}},
OM:{name:'سلطنة عُمان',english:'Oman',currency:'OMR',dial:'968',regions:{'مسقط':['مسقط','السيب','بوشر'],'شمال الباطنة':['صحار'],'ظفار':['صلالة'],'الداخلية':['نزوى']}},
JO:{name:'المملكة الأردنية الهاشمية',english:'Jordan',currency:'JOD',dial:'962',regions:{'عمّان':['عمّان'],'إربد':['إربد'],'الزرقاء':['الزرقاء'],'العقبة':['العقبة'],'البلقاء':['السلط']}},
MA:{name:'المملكة المغربية',english:'Morocco',currency:'MAD',dial:'212',regions:{'الدار البيضاء سطات':['الدار البيضاء','المحمدية'],'الرباط سلا القنيطرة':['الرباط','سلا','القنيطرة'],'مراكش آسفي':['مراكش','آسفي'],'فاس مكناس':['فاس','مكناس'],'طنجة تطوان الحسيمة':['طنجة','تطوان']}}
};
export function countryConfig(legacy){return {AE:{...legacy.AE,english:'United Arab Emirates',dial:'971'},SA:EXTRA_COUNTRIES.SA,EG:{...legacy.EG,english:'Egypt',dial:'20'},OM:EXTRA_COUNTRIES.OM,JO:EXTRA_COUNTRIES.JO,MA:EXTRA_COUNTRIES.MA};}
export const STATUS={needs_review:['يتطلب مراجعة','Needs review'],active:['نشط','Active'],hidden:['مخفي','Hidden'],sold:['تم البيع','Sold'],pending:['بانتظار المراجعة','Pending review'],rejected:['مرفوض','Rejected'],archived:['مؤرشف','Archived']};
export const PAGE_SIZE=12;
export const iconPaths={megaphone:'M3 9h5l12-5v16L8 15H3zM8 15l2 7h4l-3-6M20 9h2v6h-2',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',car:'M3 10l2-6h14l2 6v9h-3v-3H6v3H3v-9zm0 0h18M6 13h2m8 0h2',phone:'M7 2h10a1 1 0 0 1 1 1v18H6V3a1 1 0 0 1 1-1zm3 16h4',computer:'M2 3h20v13H2zm6 18h8m-4-5v5',appliance:'M5 2h14v20H5zm0 5h14m-7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',sofa:'M4 12V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6M2 10h3v6h14v-6h3v10H2zm3 10v2m14-2v2',tool:'M14 3a6 6 0 0 0-7 7L2 18l4 4 8-8a6 6 0 0 0 7-7l-4 4-4-4 4-4z',bike:'M5 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8m14 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 17l5-9 5 9H5m5-9h7l2 9M8 5h4m4-2h3l1 4',baby:'M3 8h17a8 8 0 0 1-16 0m8-6v6h8M5 19l-1 3m14-3 1 3',camel:'M2 13l3-3 3 2 3-7 3 1 3 7 2-1V4l3-2v5l-2 1v9h-3v5h-2v-5H7l-2 5H3l2-8z',heart:'M20 4a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-6 6 8 16 8 16S26 10 20 4z',home:'M2 11L12 2l10 9M5 9v13h5v-7h4v7h5V9',user:'M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 22v-4a8 8 0 0 1 16 0v4',bell:'M5 16V9a7 7 0 0 1 14 0v7l2 3H3zm5 6h4',search:'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16m6 14 6 6',plus:'M12 3v18M3 12h18',pin:'M12 22S3 13 3 9a9 9 0 0 1 18 0c0 4-9 13-9 13zm0-16a3 3 0 1 0 0 6 3 3 0 0 0 0-6',call:'M4 2l5 5-3 3c2 4 4 6 8 8l3-3 5 5c-3 6-11 0-15-4S-1 5 4 2z',check:'M3 12l6 6L21 5',flag:'M5 22V2h14l-3 5 3 5H5',clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 4v7l5 3',arrow:'M8 4l8 8-8 8',shield:'M12 2l9 4v6c0 5-9 10-9 10S3 17 3 12V6zM7 12l3 3 7-7',chart:'M3 22V2m0 20h19M7 18v-6m5 6V7m5 11V3',mail:'M2 4h20v16H2zm0 0 10 9L22 4'};
export function icon(name){return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[name]||iconPaths.grid}"/></svg>`;}
