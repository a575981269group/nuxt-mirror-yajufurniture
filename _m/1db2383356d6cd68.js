
    (() => {
        const nav = document.currentScript.previousElementSibling;
        const toggle = nav.querySelector('.yaju-gn-toggle');
        const products = nav.querySelector('.yaju-gn-products');
        const summary = products.querySelector('summary');
        const mobile = window.matchMedia('(max-width: 900px)');
        const close = () => {
            products.open = false;
            toggle.setAttribute('aria-expanded', 'false');
        };

        toggle.addEventListener('click', () => {
            if (toggle.getAttribute('aria-expanded') === 'true') {
                close();
            } else {
                toggle.setAttribute('aria-expanded', 'true');
            }
        });
        nav.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            if (products.open) {
                products.open = false;
                summary.focus();
            } else if (mobile.matches && toggle.getAttribute('aria-expanded') === 'true') {
                close();
                toggle.focus();
            } else {
                return;
            }
            event.preventDefault();
        });
        document.addEventListener('click', (event) => {
            if (!nav.contains(event.target)) close();
        });
        nav.addEventListener('focusout', (event) => {
            if (event.relatedTarget && !nav.contains(event.relatedTarget)) close();
        });
        if (mobile.addEventListener) {
            mobile.addEventListener('change', () => {
                const hadFocus = nav.contains(document.activeElement);
                close();
                if (hadFocus) (mobile.matches ? toggle : summary).focus();
            });
        }
        const search = nav.querySelector('.yaju-search');
        const setSearchMode = () => { search.open = !mobile.matches; };
        setSearchMode();
        if (mobile.addEventListener) mobile.addEventListener('change', setSearchMode);
        nav.classList.add('yaju-gn-ready');
    })();
    