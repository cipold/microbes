import './style.css';
import 'material-icons/iconfont/material-icons.css';
import {Microbes} from './microbes';

Microbes.start().catch((error) => {
	console.error(error);
	document.body.textContent = 'Sorry, this browser cannot display the simulation.';
});
