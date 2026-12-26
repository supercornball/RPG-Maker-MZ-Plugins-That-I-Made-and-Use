/*:
 * @target MZ
 * @plugindesc Plugin to allow phasing through an event.
 * @author SuperCornball
 *
 * @help
 * To be added.
 *
 * @param useNameBase
 * @text Use Name-Based System
 * @type boolean
 * @default true
 *
 * @param includePrefixes
 * @parent useNameBase
 * @text Include Prefixes
 * @type string[]
 * @default ["NPC_"]
 *
 * @param excludePrefixes
 * @parent useNameBase
 * @text Exclude Prefixes
 * @type string[]
 * @default ["NPC_Stationary_"]
 *
 * @param useCommentBase
 * @text Use Comment-Based System
 * @type boolean
 * @default true
 *
 * @param commentTag
 * @parent useCommentBase
 * @text Comment Tag Keyword
 * @type string
 * @default EventPhaser
 *
 * @param triggerMode
 * @text Trigger Mode
 * @type select
 * @option Hold Dash
 * @value dash
 * @option Always Walk
 * @value walk
 * @option Hold Custom Key
 * @value customKey
 * @default dash
 *
 * @param customKeyCode
 * @parent triggerMode
 * @text Custom KeyCode (Default 81 = Q)
 * @type number
 * @default 81
 *
 * @param pushFrames
 * @text Push Duration (Frames)
 * @type number
 * @min 0
 * @default 120
 *
 * @param phaseSe
 * @text Phase Sound Effect
 * @type struct<SoundEffect>
 * @default {"name":"","volume":"90","pitch":"100"}
 */

/*~struct~SoundEffect:
 * @param name
 * @type file
 * @dir audio/se
 * @default
 *
 * @param volume
 * @type number
 * @min 0
 * @max 100
 * @default 90
 *
 * @param pitch
 * @type number
 * @min 50
 * @max 150
 * @default 100
 */

( function() => {
	'use strict';
	
	// --- CONTROL SECTION ---
	var script = document.currentScript;
	var pluginName = script ? decodeURIComponent( script.src.match( /plugins\/(.+)\.js$/ )[1] ) : 'EventPhaser';
	var raw = PluginManager.parameters( pluginName );

	var paramUseName = raw.useNameBase === 'true';
	var paramInclude = parseArr( raw.includePrefixes );
	var paramExclude = parseArr( raw.excludePrefixes );
	var paramUseComment = raw.useCommentBase === 'true';
	var paramTag = String( raw.commentTag || '' ).trim();
	var paramMode = String( raw.triggerMode || 'dash' );
	var paramKey = Number( raw.customKeyCode || 81 );
	var paramFrames = Math.max( 0, Number( raw.pushFrames || 0 ) );
	var paramSe = parseSe( raw.phaseSe );

	var nameActive = paramUseName && paramInclude.length > 0;
	var commentActive = paramUseComment && paramTag.length > 0;
	if ( !nameActive && !commentActive ) return;

	if ( paramMode === 'customKey' && paramKey > 0 ) {
		Input.keyMapper[paramKey] = 'eventPhaserKey';
	}

	// --- HELPERS ---
	function parseArr( json ) {
		try {
			return JSON.parse( json || '[]' ).map( s => String( s ).trim() ).filter( Boolean );
		} catch ( e ) { return []; }
	}

	function parseSe( json ) {
		try {
			var o = JSON.parse( json || '{}' );
			return { name: String( o.name || '' ).trim(), volume: Number( o.volume || 90 ), pitch: Number( o.pitch || 100 ), pan: 0 };
		} catch ( e ) { return { name: '', volume: 90, pitch: 100, pan: 0 }; }
	}

	function getPageComments( page ) {
		if ( !page || !page.list ) return '';
		return page.list.filter( c => c.code === 108 || c.code === 408 ).map( c => c.parameters[0] ).join( '\n' );
	}

	function parseTag( text ) {
		var rx = new RegExp( '<' + paramTag.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) + '(?:\\s*:\\s*([^>]+))?>', 'i' );
		var m = text.match( rx );
		if ( !m ) return null;
		var ov = {};
		if ( m[1] ) {
			m[1].split( ',' ).forEach( pair => {
				var kv = pair.split( '=' );
				if ( kv.length < 2 ) return;
				var k = kv[0].trim().toLowerCase();
				var v = kv.slice( 1 ).join( '=' ).trim();
				if ( k === 'global' ) ov.global = v.toLowerCase() === 'true';
				if ( k === 'frames' && !isNaN( Number( v ) ) ) ov.frames = Math.max( 0, Number( v ) );
				if ( k === 'mode' ) ov.mode = v.toLowerCase() === 'customkey' ? 'customKey' : v.toLowerCase();
				if ( k === 'se' ) ov.seName = v.toLowerCase() === 'none' ? '' : v;
				if ( k === 'vol' && !isNaN( Number( v ) ) ) ov.seVol = Number( v );
				if ( k === 'pitch' && !isNaN( Number( v ) ) ) ov.sePitch = Number( v );
			} );
		}
		return ov;
	}

	function matchName( name ) {
		if ( !nameActive || !name ) return false;
		if ( paramExclude.some( p => name.startsWith( p ) ) ) return false;
		return paramInclude.some( p => name.startsWith( p ) );
	}

	// --- GAME_EVENT ---
	var _Game_Event_initialize = Game_Event.prototype.initialize;
	Game_Event.prototype.initialize = function( mapId, eventId ) {
		this._globalPhaser = null;
		this._activePhaser = null;
		if ( commentActive && $dataMap && $dataMap.events[eventId] ) {
			var pages = $dataMap.events[eventId].pages || [];
			for ( var i = 0; i < pages.length; i++ ) {
				var parsed = parseTag( getPageComments( pages[i] ) );
				if ( parsed && parsed.global ) { this._globalPhaser = parsed; break; }
			}
		}
		_Game_Event_initialize.call( this, mapId, eventId );
	};

	var _Game_Event_setupPageSettings = Game_Event.prototype.setupPageSettings;
	Game_Event.prototype.setupPageSettings = function() {
		_Game_Event_setupPageSettings.call( this );
		var ev = this.event();
		var byName = ev ? matchName( ev.name ) : false;
		var byPage = commentActive ? parseTag( getPageComments( this.page() ) ) : null;
		var ov = byPage || this._globalPhaser;
		if ( !byName && !ov ) { this._activePhaser = null; return; }
		ov = ov || {};
		this._activePhaser = {
			frames: ov.frames !== undefined ? ov.frames : paramFrames,
			mode: ov.mode || paramMode,
			se: {
				name: ov.seName !== undefined ? ov.seName : paramSe.name,
				volume: ov.seVol !== undefined ? ov.seVol : paramSe.volume,
				pitch: ov.sePitch !== undefined ? ov.sePitch : paramSe.pitch,
				pan: 0
			}
		};
	};

	// --- GAME_PLAYER ---
	var _Game_Player_initialize = Game_Player.prototype.initialize;
	Game_Player.prototype.initialize = function() {
		_Game_Player_initialize.call( this );
		this._phaserFrames = 0;
		this._phaserPlayedSe = false;
	};

	Game_Player.prototype.phaserInputOk = function( mode ) {
		if ( mode === 'walk' ) return true;
		if ( mode === 'customKey' ) return Input.isPressed( 'eventPhaserKey' );
		return this.isDashing();
	};

	var _Game_Player_update = Game_Player.prototype.update;
	Game_Player.prototype.update = function( sceneActive ) {
		_Game_Player_update.call( this, sceneActive );
		if ( !sceneActive || Input.dir4 === 0 || this.isMoving() ) {
			if ( this.isMoving() || Input.dir4 === 0 ) {
				this._phaserFrames = 0;
				this._phaserPlayedSe = false;
			}
			return;
		}
		var fx = $gameMap.roundXWithDirection( this._x, Input.dir4 );
		var fy = $gameMap.roundYWithDirection( this._y, Input.dir4 );
		var target = $gameMap.eventsXyNt( fx, fy ).find( e => e.isNormalPriority() && e._activePhaser );
		if ( target && this.phaserInputOk( target._activePhaser.mode ) ) {
			this._phaserFrames++;
		} else {
			this._phaserFrames = 0;
			this._phaserPlayedSe = false;
		}
	};

	var _Game_Player_isCollidedWithEvents = Game_Player.prototype.isCollidedWithEvents;
	Game_Player.prototype.isCollidedWithEvents = function( x, y ) {
		var solids = $gameMap.eventsXyNt( x, y ).filter( e => e.isNormalPriority() );
		if ( solids.length === 0 ) return false;

		var allCanPass = solids.every( e => {
			var c = e._activePhaser;
			return c && this.phaserInputOk( c.mode ) && this._phaserFrames >= c.frames;
		} );

		if ( allCanPass ) {
			if ( !this._phaserPlayedSe ) {
				this._phaserPlayedSe = true;
				var se = solids[0]._activePhaser.se;
				if ( se && se.name ) AudioManager.playSe( se );
			}
			return false;
		}
		return _Game_Player_isCollidedWithEvents.call( this, x, y );
	};
} )();
