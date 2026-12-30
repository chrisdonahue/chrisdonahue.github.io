import { pages } from './pages.js';

const root = document.querySelector('.news');
pages([...root.querySelectorAll('li')], root.querySelector('.pager'), 12);
