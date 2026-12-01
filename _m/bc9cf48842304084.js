
(function(){
  var slides=document.querySelectorAll('.hero-slide'), dots=document.querySelectorAll('.slide-dots button'), cur=0, timer;
  var mobile=window.matchMedia?window.matchMedia('(max-width:560px)').matches:window.innerWidth<=560;
  var reducedMotion=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)').matches:false;
  var autoRotate=!mobile&&!reducedMotion;
  function hydrate(slide){
    if(!slide || slide.dataset.hydrated) return;
    slide.dataset.hydrated='1';
    var img=slide.querySelector('img[data-src]');
    if(!img) return;
    var src=img.getAttribute('data-src');
    if(src) img.setAttribute('src',src);
    var srcs=img.getAttribute('data-srcset');
    if(srcs) img.setAttribute('srcset',srcs);
    var pic=slide.querySelector('picture source[data-srcset]');
    if(pic){ var p=pic.getAttribute('data-srcset'); if(p){ pic.setAttribute('srcset',p); pic.removeAttribute('data-srcset'); } }
  }
  window.__yjHydrateHero=hydrate;
  function show(i){
    if(!slides[i]) return;
    hydrate(slides[i]);
    slides.forEach(function(s,idx){s.classList.toggle('active',idx===i);});
    dots.forEach(function(d,idx){d.setAttribute('aria-selected',idx===i?'true':'false');});
    cur=i;
  }
  function next(){show((cur+1)%slides.length);}
  function reset(){clearInterval(timer); timer=autoRotate?setInterval(next,6500):null;}
  dots.forEach(function(d,idx){d.addEventListener('click',function(){show(idx);reset();});});
  if(autoRotate){
    reset();
    var idle=window.requestIdleCallback||function(fn){return setTimeout(fn,1200);};
    idle(function(){ for(var i=1;i<slides.length;i++) hydrate(slides[i]); });
    window.addEventListener('load',function(){ setTimeout(function(){ for(var i=1;i<slides.length;i++) hydrate(slides[i]); },400); });
  }
})();
