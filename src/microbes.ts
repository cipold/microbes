import {Core} from './core';

export class Microbes {
	static async start() {
		(await Core.create()).start();
	}
}
