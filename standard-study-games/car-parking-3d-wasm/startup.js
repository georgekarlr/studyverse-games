// Render a visible startup message even if a dependent module cannot initialize.
import * as startup from './startup-errors.js';
const root=document.querySelector('main');
import('./main.js').catch(error=>startup.showStartupFailure(root,startup.reportFailure(error,'startup')));
