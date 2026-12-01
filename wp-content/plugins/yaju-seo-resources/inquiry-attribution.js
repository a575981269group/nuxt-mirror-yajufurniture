(function () {
  'use strict';
  var key='yaju_inquiry_source_v1';
  var allowed=['landing_path','referrer_host','utm_source','utm_medium','utm_campaign'];
  var params=new URLSearchParams(location.search);
  var source={};
  try { source=JSON.parse(sessionStorage.getItem(key)||'{}')||{}; } catch(e) {}
  if (typeof source!=='object' || Array.isArray(source)) source={};
  var ref='';
  try { ref=document.referrer?new URL(document.referrer).hostname:''; } catch(e) {}
  var campaign=params.get('utm_source')||params.get('utm_campaign');
  var external=ref && ref!==location.hostname;
  if (!source.landing_path || campaign || external) {
    source={landing_path:location.pathname,referrer_host:external?ref:'',utm_source:params.get('utm_source')||'',utm_medium:params.get('utm_medium')||'',utm_campaign:params.get('utm_campaign')||''};
    try { sessionStorage.setItem(key,JSON.stringify(source)); } catch(e) {}
  }
  function fill() {
    document.querySelectorAll('form.yj-rfq, form.quote-form').forEach(function(form) {
      var model = params.get('product');
      var message = form.querySelector('[name="yj_message"]');
      if (message && !message.value.trim() && model && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(model)) {
        message.value = 'Model: ' + model + '\n';
      }
      allowed.forEach(function(field) {
        var input=form.querySelector('[name="yj_attr_'+field+'"]');
        if (input) input.value=String(source[field]||'').slice(0,200);
      });
    });
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',fill); else fill();
}());
