// Production ads deliberately disabled pending verified AdSense/AdMob configuration.
export const commercialBannerConfig=Object.freeze({enabled:false,publisherId:'',slotId:'',approved:false});
export const bannerRouteAllowed=route=>['home','market','listing','categories','featured'].includes(route);
export function bannerSpace({route,preview=false,t}) {
 if(!preview||!bannerRouteAllowed(route))return '';
 return '<aside class="royal-banner-space" aria-label="'+t('موضع الإعلان الاختباري','QA banner placement')+'"><span>'+t('معاينة موضع فقط — الإعلانات التجارية غير مفعّلة','Placement preview only — commercial ads disabled')+'</span></aside>';
}
