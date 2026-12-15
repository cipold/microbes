import * as PIXI from 'pixi.js'
import type {Food} from "./food";
import type {Microbe} from "./microbe";

export class Graphics {
	private readonly optimized: boolean;

	// Parameters
	private readonly resolutionFactor: number;
	private readonly zoomFactor: number;

	// Relative size factors used for texture generation
	private textureSizeFactor: number;
	private readonly tsfMicrobe: number;
	private readonly tsfFood: number;
	private readonly tsfExplosion: number;
	private readonly tsfHover: number;
	private readonly tsfHoverFill: number;

	// Renderer
	private readonly renderer: PIXI.Renderer;

	// Stages
	private readonly stage: PIXI.Container;
	private readonly scalingStage: PIXI.Container;

	// Background
	private readonly background: PIXI.Sprite;
	private backgroundTexture?: PIXI.Texture;

	// Microbes & food
	private readonly microbesContainer: PIXI.ParticleContainer;
	private readonly foodContainer: PIXI.ParticleContainer;
	private readonly explosionsContainer: PIXI.ParticleContainer;

	// Text
	private readonly statusText: PIXI.Text;

	private explosionTexture?: PIXI.Texture;
	private hoverTexture?: PIXI.Texture;
	private hoverFillTexture?: PIXI.Texture;
	private microbeTexture?: PIXI.Texture;
	private foodTexture?: PIXI.Texture;
	// Replaced textures, destroyed after the next render: until then a shader may still have them bound
	private texturesToDestroy: (PIXI.Texture | undefined)[] = [];

	// The renderer is created asynchronously in pixi.js 8, so use Graphics.create() instead of the constructor.
	static async create(optimized: boolean, debug: boolean) {
		const fullResolution = window.devicePixelRatio || 1;
		const lowResolution = fullResolution > 1 ? 1 : 0.5;
		const renderer = await PIXI.autoDetectRenderer({
			width: 800,
			height: 800,
			background: 0x0b0b20,
			antialias: !optimized,
			resolution: optimized ? lowResolution : fullResolution
		});
		return new Graphics(renderer, optimized, debug);
	}

	private constructor(renderer: PIXI.Renderer, optimized: boolean, debug: boolean) {
		this.optimized = optimized;

		// Parameters
		this.resolutionFactor = 1;
		this.zoomFactor = 1;

		// Relative size factors used for texture generation
		this.textureSizeFactor = 1;
		this.tsfMicrobe = 20;
		this.tsfFood = 20;
		this.tsfExplosion = 100;
		this.tsfHover = 80;
		this.tsfHoverFill = 80;

		// Renderer
		this.renderer = renderer;
		this.renderer.canvas.style.position = 'absolute';
		this.renderer.canvas.style.top = '0';
		this.renderer.canvas.style.width = '100%';
		this.renderer.canvas.style.height = '100%';
		document.body.appendChild(this.renderer.canvas);

		// Stages
		this.stage = new PIXI.Container();
		this.scalingStage = new PIXI.Container();
		this.stage.addChild(this.scalingStage);

		// Background
		this.background = new PIXI.Sprite();
		this.background.anchor.set(0.5);
		this.scalingStage.addChild(this.background);

		// Microbes & food
		// Dynamic properties are uploaded every frame: "vertex" covers scale, "color" covers alpha.
		this.microbesContainer = new PIXI.ParticleContainer({
			dynamicProperties: {vertex: true, position: true, rotation: true, color: !optimized}
		});
		this.foodContainer = new PIXI.ParticleContainer({
			dynamicProperties: {vertex: true, position: true, rotation: false, color: !optimized}
		});
		this.explosionsContainer = new PIXI.ParticleContainer({
			dynamicProperties: {vertex: true, position: true, rotation: false, color: true}
		});
		this.scalingStage.addChild(this.microbesContainer);
		this.scalingStage.addChild(this.foodContainer);
		this.scalingStage.addChild(this.explosionsContainer);

		// Text
		this.statusText = new PIXI.Text({text: 'Loading...', style: {fontFamily: 'Arial', fontSize: 15, fill: 0x606060}});
		this.statusText.x = 10;
		this.statusText.y = 80;
		if (debug) this.stage.addChild(this.statusText);
	}

	// Render the drawing into a texture and free the drawing's own GPU data right away
	static toTexture(renderer: PIXI.Renderer, g: PIXI.Graphics) {
		const texture = renderer.generateTexture(g);
		g.destroy();
		return texture;
	}

	static getMicrobeTexture(renderer: PIXI.Renderer, tsf: number) {
		const g = new PIXI.Graphics();

		function centerFeature(width: number, length: number, position: number, color: number) {
			g.moveTo((position - 0.5 * length) * tsf, 0);
			g.lineTo((position + 0.5 * length) * tsf, 0);
			g.stroke({width: width * tsf, color});
		}

		function symmetricFeature(width: number, length: number, position: number, distance: number, color: number) {
			g.moveTo((position - 0.5 * length) * tsf, -0.5 * distance * tsf);
			g.lineTo((position + 0.5 * length) * tsf, -0.5 * distance * tsf);
			g.moveTo((position - 0.5 * length) * tsf, 0.5 * distance * tsf);
			g.lineTo((position + 0.5 * length) * tsf, 0.5 * distance * tsf);
			g.stroke({width: width * tsf, color});
		}

		// Nose
		centerFeature(2 / 5, 2 / 5, 1 / 5, 0xff0000)
		symmetricFeature(0.25 / 5, 0.25 / 5, 1.75 / 5, 1.25 / 5, 0xb00000)

		// Body
		centerFeature(3 / 5, 3 / 5, -1.5 / 5, 0x00ff00)
		centerFeature(2 / 5, 2 / 5, -1.5 / 5, 0x90e000)

		// Eyes
		symmetricFeature(1.2 / 5, 1.2 / 5, 0 / 5, 1.3 / 5, 0xffffff)
		symmetricFeature(0.5 / 5, 0.5 / 5, 0.35 / 5, 0.9 / 5, 0x000000)


		return Graphics.toTexture(renderer, g);
	}

	static getFoodTexture(renderer: PIXI.Renderer, tsf: number) {
		const g = new PIXI.Graphics();

		g.circle(0, 0, 0.5 * tsf);
		g.fill({color: 0x9696ff, alpha: 1.0});

		return Graphics.toTexture(renderer, g);
	}

	static getExplosionTexture(renderer: PIXI.Renderer, tsf: number) {
		const g = new PIXI.Graphics();

		g.circle(0, 0, 0.5 * tsf);
		g.fill({color: 0xffffff, alpha: 1.0});

		return Graphics.toTexture(renderer, g);
	}

	static getBackgroundTexture(scaledRadius: number, borderSoftUnscaled: number, borderHardUnscaled: number) {
		const r = scaledRadius;
		const canvas = document.createElement('canvas');
		canvas.width = 2 * r;
		canvas.height = 2 * r;
		const context = canvas.getContext('2d');

		if (context) {
			const gradient = context.createRadialGradient(r, r, 0, r, r, r);
			gradient.addColorStop(0, '#0d0d28');
			gradient.addColorStop(borderSoftUnscaled, '#161638');
			gradient.addColorStop(borderHardUnscaled, '#303060');
			gradient.addColorStop(1, 'rgba(11, 11, 32, 0)');
			context.fillStyle = gradient;
			context.fillRect(0, 0, 2 * r, 2 * r);
		}

		return PIXI.Texture.from(canvas);
	}

	static getHoverTexture(renderer: PIXI.Renderer, tsf: number) {
		const g = new PIXI.Graphics();

		g.circle(0, 0, 0.5 * tsf);
		g.fill({color: 0x9696ff, alpha: 0.2});

		return Graphics.toTexture(renderer, g);
	}

	static getHoverFillTexture(tsf: number) {
		const r = 0.5 * tsf;
		const canvas = document.createElement('canvas');
		canvas.width = tsf;
		canvas.height = tsf;
		const context = canvas.getContext('2d');

		if (context) {
			context.beginPath();
			context.arc(r, r, r, 0, 2 * Math.PI);
			context.closePath();
			const gradient = context.createRadialGradient(r, r, 0, r, r, r);
			gradient.addColorStop(0.2, 'rgba(150, 150, 255, 0.2)');
			gradient.addColorStop(0.7, 'rgba(150, 150, 255, 0.2)');
			gradient.addColorStop(1, 'rgba(150, 150, 255, 0.6)');
			context.fillStyle = gradient;
			context.fill();
		}

		return PIXI.Texture.from(canvas);
	}

	getInteractive() {
		return this.renderer.canvas;
	}

	resizeCanvas(hoverPos: any, microbes: Microbe[], food: Food[], worldWidth: number, worldHeight: number, radius: number, borderSoftRel: number, borderHardRel: number) {
		// Calculate resolution by normalizing with device based pixel ratio and scaling it with desired resolution factor
		const resolution = /*window.devicePixelRatio * */this.resolutionFactor;
		const width = window.innerWidth * resolution;
		const height = window.innerHeight * resolution;

		this.renderer.resize(window.innerWidth, window.innerHeight);

		// Calculate factor by which all elements are scaled up (used for zooming)
		const worldCanvasFactor = Math.min(width, height) / Math.min(worldWidth, worldHeight);
		const scaleFactor = this.zoomFactor * worldCanvasFactor;

		this.textureSizeFactor = scaleFactor;
		this.refreshTextures(hoverPos, microbes, food, scaleFactor * radius, borderSoftRel, borderHardRel);

		this.scalingStage.scale.x = scaleFactor;
		this.scalingStage.scale.y = scaleFactor;
		this.scalingStage.x = scaleFactor * width / worldCanvasFactor / 2;
		this.scalingStage.y = scaleFactor * height / worldCanvasFactor / 2;
		this.scalingStage.pivot.x = worldWidth / 2;
		this.scalingStage.pivot.y = worldHeight / 2;

		this.background.x = worldWidth / 2;
		this.background.y = worldHeight / 2;
		this.background.scale.x = 1 / scaleFactor;
		this.background.scale.y = 1 / scaleFactor;
	}

	drawMicrobe(microbe: any, time: number) {
		const sprite = microbe.sprite;
		sprite.rotation = microbe.orientation;
		sprite.x = microbe.x;
		sprite.y = microbe.y;
		sprite.scaleX = (5 + microbe.size * 5 / 3) / (this.tsfMicrobe * this.textureSizeFactor);
		sprite.scaleY = (5 + microbe.size * 5 / 3) / (this.tsfMicrobe * this.textureSizeFactor);

		// Highlight
		if (!this.optimized) {
			const smallSpecialDiff = time - microbe.smallSpecial;
			if (smallSpecialDiff >= 0 && smallSpecialDiff <= 1) {
				const smallSpecialFactor = 1 - smallSpecialDiff;
				sprite.alpha = 0.7 + 0.3 * smallSpecialFactor * smallSpecialFactor;
			} else {
				sprite.alpha = 0.7;
			}

			let largeSpecialDiff = time - microbe.largeSpecial;
			if (largeSpecialDiff >= 0 && largeSpecialDiff <= 1) {
				if (!microbe.explosionSprite) {
					const sprite = new PIXI.Particle({texture: this.explosionTexture!, anchorX: 0.5, anchorY: 0.5});
					microbe.explosionSprite = sprite;
					this.explosionsContainer.addParticle(sprite);
				}

				let largeSpecialFactor = 1 - largeSpecialDiff;
				largeSpecialFactor = largeSpecialFactor * largeSpecialFactor * largeSpecialFactor;

				microbe.explosionSprite.x = microbe.x;
				microbe.explosionSprite.y = microbe.y;
				microbe.explosionSprite.alpha = largeSpecialFactor * largeSpecialFactor * largeSpecialFactor;
				microbe.explosionSprite.scaleX = 2 * 40 * (1 - largeSpecialFactor) / (this.tsfExplosion * this.textureSizeFactor);
				microbe.explosionSprite.scaleY = 2 * 40 * (1 - largeSpecialFactor) / (this.tsfExplosion * this.textureSizeFactor);
			} else {
				if (microbe.explosionSprite) {
					this.explosionsContainer.removeParticle(microbe.explosionSprite);
					delete microbe.explosionSprite;
				}
			}
		}
	}

	drawFood(foodItem: any, time: number) {
		const sprite = foodItem.sprite;
		sprite.x = foodItem.x;
		sprite.y = foodItem.y;
		sprite.scaleX = 2 * (foodItem.sqrtSize + 1) / (this.tsfFood * this.textureSizeFactor);
		sprite.scaleY = 2 * (foodItem.sqrtSize + 1) / (this.tsfFood * this.textureSizeFactor);

		// Highlight
		if (!this.optimized) {
			let specialDiff = time - foodItem.special;
			if (specialDiff >= 0 && specialDiff <= 1) {
				const specialFactor = 1 - specialDiff;
				sprite.alpha = 0.7 + 0.3 * specialFactor * specialFactor;
			} else {
				sprite.alpha = 0.7;
			}
		}
	}

	draw(rotation: number, time: number, hoverPos: any, dropRadius: number, feedLevel: number, microbes: Microbe[], food: Food[], fps: number, updateLoad: number, drawLoad: number) {
		this.scalingStage.rotation = rotation;

		// Draw hover positions
		for (let i in hoverPos) {
			if (hoverPos.hasOwnProperty(i)) {
				const p = hoverPos[i];
				if (!p.hoverSprite) {
					const sprite = new PIXI.Sprite(this.hoverTexture);
					sprite.anchor.set(0.5);
					this.scalingStage.addChild(sprite);
					p.hoverSprite = sprite;
				}
				if (!p.hoverFillSprite) {
					const sprite = new PIXI.Sprite(this.hoverFillTexture);
					sprite.anchor.set(0.5);
					this.scalingStage.addChild(sprite);
					p.hoverFillSprite = sprite;
				}

				const worldPos = this.scalingStage.toLocal(new PIXI.Point(p.x, p.y));
				p.hoverSprite.position = worldPos;
				p.hoverSprite.scale.x = 2 * dropRadius / (this.tsfHover * this.textureSizeFactor);
				p.hoverSprite.scale.y = 2 * dropRadius / (this.tsfHover * this.textureSizeFactor);
				p.hoverFillSprite.position = worldPos;
				p.hoverFillSprite.scale.x = 2 * dropRadius / (this.tsfHoverFill * this.textureSizeFactor);
				p.hoverFillSprite.scale.y = 2 * dropRadius / (this.tsfHoverFill * this.textureSizeFactor);
				p.hoverFillSprite.alpha = Math.sqrt(feedLevel);
			}
		}

		this.statusText.text = Math.round(fps) + ' fps | u: ' + (100 * updateLoad).toFixed(0) + '% | d: ' + (100 * drawLoad).toFixed(0) + '%\n' +
			microbes.length + ' microbes\n' +
			food.length + ' food';

		for (let i = 0; i < microbes.length; i++) {
			this.drawMicrobe(microbes[i], time);
		}

		for (let i = 0; i < food.length; i++) {
			this.drawFood(food[i], time);
		}

		this.renderer.render(this.stage);

		for (const texture of this.texturesToDestroy) {
			texture?.destroy(true);
		}
		this.texturesToDestroy = [];
	}

	addMicrobe(microbe: any) {
		const sprite = new PIXI.Particle({texture: this.microbeTexture!, anchorX: 3 / 5, anchorY: 0.5});
		microbe.sprite = sprite;
		this.microbesContainer.addParticle(sprite);
	}

	removeMicrobe(microbe: any) {
		this.microbesContainer.removeParticle(microbe.sprite);
		delete microbe.sprite;
		if (microbe.explosionSprite) {
			this.explosionsContainer.removeParticle(microbe.explosionSprite);
			delete microbe.explosionSprite;
		}
	}

	addFood(foodItem: any) {
		const sprite = new PIXI.Particle({texture: this.foodTexture!, anchorX: 0.5, anchorY: 0.5});
		foodItem.sprite = sprite;
		this.foodContainer.addParticle(sprite);
	}

	removeFood(foodItem: any) {
		this.foodContainer.removeParticle(foodItem.sprite);
		delete foodItem.sprite;
	}

	removeHoverPos(hoverPos: any) {
		if (hoverPos.hoverSprite) {
			this.scalingStage.removeChild(hoverPos.hoverSprite);
			hoverPos.hoverSprite.destroy();
			delete hoverPos.hoverSprite;
		}
		if (hoverPos.hoverFillSprite) {
			this.scalingStage.removeChild(hoverPos.hoverFillSprite);
			hoverPos.hoverFillSprite.destroy();
			delete hoverPos.hoverFillSprite;
		}
	}

	refreshTextures(hoverPos: any, microbes: any[], food: any[], scaledRadius: number, borderSoftRel: number, borderHardRel: number) {
		this.texturesToDestroy.push(this.explosionTexture, this.hoverTexture, this.hoverFillTexture, this.microbeTexture, this.foodTexture, this.backgroundTexture);

		this.explosionTexture = Graphics.getExplosionTexture(this.renderer, Math.max(this.tsfExplosion * this.textureSizeFactor, 3));
		this.hoverTexture = Graphics.getHoverTexture(this.renderer, Math.max(this.tsfHover * this.textureSizeFactor, 3));
		this.hoverFillTexture = Graphics.getHoverFillTexture(Math.max(this.tsfHoverFill * this.textureSizeFactor, 3));
		this.microbeTexture = Graphics.getMicrobeTexture(this.renderer, Math.max(this.tsfMicrobe * this.textureSizeFactor, 3));
		this.foodTexture = Graphics.getFoodTexture(this.renderer, Math.max(this.tsfFood * this.textureSizeFactor, 3));
		this.backgroundTexture = Graphics.getBackgroundTexture(scaledRadius, borderSoftRel, borderHardRel);

		for (let i in hoverPos) {
			if (hoverPos.hasOwnProperty(i)) {
				const p = hoverPos[i];
				if (p.hoverSprite) {
					p.hoverSprite.texture = this.hoverTexture;
				}
				if (p.hoverFillSprite) {
					p.hoverFillSprite.texture = this.hoverFillTexture;
				}
			}
		}

		// A particle container draws all its particles with one shared texture, so switch it together with the particles
		this.microbesContainer.texture = this.microbeTexture;
		this.explosionsContainer.texture = this.explosionTexture;
		for (let i = 0; i < microbes.length; i++) {
			microbes[i].sprite.texture = this.microbeTexture;
			if (microbes[i].explosionSprite) {
				microbes[i].explosionSprite.texture = this.explosionTexture;
			}
		}
		this.foodContainer.texture = this.foodTexture;
		for (let i = 0; i < food.length; i++) {
			food[i].sprite.texture = this.foodTexture;
		}
		// Re-upload the static particle properties (texture coordinates)
		this.microbesContainer.update();
		this.explosionsContainer.update();
		this.foodContainer.update();

		this.background.texture = this.backgroundTexture;
	}

	toWorldPos(x: number, y: number) {
		return this.scalingStage.toLocal(new PIXI.Point(x, y));
	}

	setShowDebugInformation(on: boolean) {
		if (on) {
			this.stage.addChild(this.statusText);
		} else {
			this.stage.removeChild(this.statusText);
		}
	}
}
