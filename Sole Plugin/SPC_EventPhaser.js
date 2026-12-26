/*:
 * @target MZ
 * @plugindesc Plugin to allow phasing through an event.
 * @author SuperCornball
 *
 * @param useEventName
 * @text Use Name-Based System
 * @desc Activate detection based on the prefix of the event name.
 * @type boolean
 * @default true
 *
 * @param includePrefix
 * @parent useEventName
 * @text Include Prefixes
 * @desc A list of event name prefixes that can be passed through.
 * @type string[]
 * @default ["NPC_"]
 *
 * @param excludePrefix
 * @parent useEventName
 * @text Exclude Prefixes
 * @desc A list of event name prefixes that are excluded so that the event remains solid.
 * @type string[]
 * @default ["NPC_Stationary_"]
 *
 * @param useEventPageComment
 * @text Use Comment-Based System
 * @desc Activate detection based on <...> comment tag in Event Page.
 * @type boolean
 * @default true
 *
 * @param commentTag
 * @parent useEventPageComment
 * @text Comment Tag Keyword
 * @desc The keyword to be called in the <...> (without the braces).
 * @type string
 * @default EventPhaser
 *
 * @param triggerMode
 * @text Trigger Mode
 * @desc The required input for the effect to be triggered.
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
 * @text Custom KeyCode (default: 81 = Q)
 * @desc Button key code for the trigger when choosing the option Hold Custom Key (in number).
 * @type number
 * @default 81
 *
 * @param pushFrameDuration
 * @text Push Duration (Frames)
 * @desc Waiting time for pushing before the activation (60 = 1 second, 0 = instant).
 * @type number
 * @min 0
 * @default 120
 *
 * @param phaseSe
 * @text Phase Sound Effect
 * @desc SE from audio/se/ when passing an event (empty = None).
 * @type struct<SoundEffect>
 * @default {"name":"","volume":"90","pitch":"100"}
 *
 * @help
 * The purpose of this plugin is so that you can pass through event, mainly for but not restricted to NPCs,
 * the example scenario for that would be when your NPC had a fixed move route loop, and they need to go to a corner or a
 * dead end, of which if your player went to the event/NPC's path, their route won't stop nor they let you out of their way
 * due to the obstacles around the player position. And in that kind of scenario, this plugin fixes the problem by
 * making the player able to (by default) sprint/dash towards the event or the NPC so that they are able to both escape and
 * unblock the event/NPC's move route.
 *
 * By default you can change the options from the Parameters panel, but can also do it manually with the comment tag.
 *
 * Comment tag basic uses structure:
 * Basic Tag : <EventPhaser> (Or anything you set in Comment Tag Keyword)
 * Override  : <EventPhaser: Global = True, Frames = 30, Mode = CustomKey, Key = 69, SE = Move1, Vol = 80, Pitch = 120>
 */

/*~struct~SoundEffect:
 * @param name
 * @text SE File Name
 * @desc Sound file from audio/se/ (empty = None / no sound).
 * @type file
 * @dir audio/se
 * @default
 *
 * @param volume
 * @text Volume
 * @type number
 * @min 0
 * @max 100
 * @default 90
 *
 * @param pitch
 * @text Pitch
 * @type number
 * @min 50
 * @max 150
 * @default 100
 */

( function() {
	'use strict';
	
	var thisFile = document.currentScript;
	var pluginName = thisFile
		? decodeURIComponent( thisFile.src.match( /plugins\/(.+)\.js$/ )[ 1 ] )
		: 'SPC_EventPhaser';
	var rawParams = PluginManager.parameters( pluginName );

	var paramUseName = rawParams.useEventName === 'true';
	var paramInclude = parseStringArray( rawParams.includePrefix );
	var paramExclude = parseStringArray( rawParams.excludePrefix );

	var paramUseComment = rawParams.useEventPageComment === 'true';
	var paramTag = String( rawParams.commentTag || '' ).trim();

	var paramMode = String( rawParams.triggerMode || 'dash' );
	var paramKey = Number( rawParams.customKeyCode || 81 );
	var paramFrames = Math.max( 0, Number( rawParams.pushFrameDuration || 0 ) );
	var paramSe = parseSoundStruct( rawParams.phaseSe );

	var isNameActive = paramUseName && paramInclude.length > 0;
	var isCommentActive = paramUseComment && paramTag.length > 0;
	if ( !isNameActive && !isCommentActive ) return;

	if ( paramMode === 'customKey' && paramKey > 0 ) {
		Input.keyMapper[paramKey] = 'eventPhaserKey_' + paramKey;
	}
	
	function parseStringArray( rawJson ) {
		if ( !rawJson ) return [];
		try {
			var arr = JSON.parse( rawJson );
			return Array.isArray( arr )
				? arr.map( function( item ) { return String( item || '' ).trim(); } ).filter( Boolean )
				: [];
		} catch ( e ) {
			return [];
		}
	}

	function parseSoundStruct( rawJson ) {
		var fallback = { name: '', volume: 90, pitch: 100, pan: 0 };
		if ( !rawJson ) return fallback;
		try {
			var obj = JSON.parse( rawJson );
			return {
				name: String( obj.name || '' ).trim(),
				volume: Number( obj.volume || 90 ),
				pitch: Number( obj.pitch || 100 ),
				pan: 0
			};
		} catch ( e ) {
			return fallback;
		}
	}

	function getPageComment( page ) {
		if ( !page || !Array.isArray( page.list ) ) return '';
		return page.list
			.filter( function( cmd ) { return cmd && ( cmd.code === 108 || cmd.code === 408 ); } )
			.map( function( cmd ) { return cmd.parameters[0]; } )
			.join( '\n' );
	}

	function parseCommentTag( text ) {
		if ( !text ) return null;
		var escaped = paramTag.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );
		var pattern = new RegExp( '<' + escaped + '(?:\\s*:\\s*([^>]+))?>', 'i' );
		var match = text.match( pattern );
		if ( !match ) return null;

		var override = {};
		if ( match[1] ) {
			match[1].split( ',' ).forEach( function( pair ) {
				var seg = pair.split( '=' );
				if ( seg.length < 2 ) return;
				var key = seg[0].trim().toLowerCase();
				var val = seg.slice( 1 ).join( '=' ).trim();

				if ( key === 'global' ) override.global = val.toLowerCase() === 'true';
				if ( key === 'frames' && !isNaN( Number( val ) ) ) override.frames = Math.max( 0, Number( val ) );
				if ( key === 'mode' ) override.mode = val.toLowerCase() === 'customkey' ? 'customKey' : val.toLowerCase();
				if ( key === 'key' && !isNaN( Number( val ) ) ) override.key = Number( val );
				if ( key === 'se' ) override.seName = val.toLowerCase() === 'none' ? '' : val;
				if ( key === 'vol' && !isNaN( Number( val ) ) ) override.seVol = Number( val );
				if ( key === 'pitch' && !isNaN( Number( val ) ) ) override.sePitch = Number( val );
			} );
		}
		return override;
	}

	function matchEventName( name ) {
		if ( !isNameActive || !name ) return false;
		if ( paramExclude.some( function( prefix ) { return name.startsWith( prefix ); } ) ) return false;
		return paramInclude.some( function( prefix ) { return name.startsWith( prefix ); } );
	}
	
	var _Game_Event_initialize = Game_Event.prototype.initialize;
	Game_Event.prototype.initialize = function( mapId, eventId ) {
		this._globalPhaser = null;
		this._activePhaser = null;
		if ( isCommentActive && $dataMap && $dataMap.events[ eventId ] ) {
			var pageList = $dataMap.events[ eventId ].pages || [];
			for ( var i = 0; i < pageList.length; i++ ) {
				var parsed = parseCommentTag( getPageComment( pageList[ i ] ) );
				if ( parsed && parsed.global ) {
					this._globalPhaser = parsed;
					break;
				}
			}
		}
		_Game_Event_initialize.call( this, mapId, eventId );
	};

	var _Game_Event_setupPageSettings = Game_Event.prototype.setupPageSettings;
	Game_Event.prototype.setupPageSettings = function() {
		_Game_Event_setupPageSettings.call( this );
		var ev = this.event();
		var byName = ev ? matchEventName( ev.name ) : false;
		var byPage = isCommentActive ? parseCommentTag( getPageComment( this.page() ) ) : null;
		var ov = byPage || this._globalPhaser;

		if ( !byName && !ov ) {
			this._activePhaser = null;
			return;
		}

		ov = ov || {};
		var activeMode = ov.mode || paramMode;
		var activeKey = ov.key !== undefined ? ov.key : paramKey;
		if ( activeMode === 'customKey' && activeKey > 0 ) {
			Input.keyMapper[ activeKey ] = 'eventPhaserKey_' + activeKey;
		}

		this._activePhaser = {
			frames: ov.frames !== undefined ? ov.frames : paramFrames,
			mode: activeMode,
			key: activeKey,
			se: {
				name: ov.seName !== undefined ? ov.seName : paramSe.name,
				volume: ov.seVol !== undefined ? ov.seVol : paramSe.volume,
				pitch: ov.sePitch !== undefined ? ov.sePitch : paramSe.pitch,
				pan: 0
			}
		};
	};
	
	var _Game_Player_initialize = Game_Player.prototype.initialize;
	Game_Player.prototype.initialize = function() {
		_Game_Player_initialize.call( this );
		this._phaserFrames = 0;
		this._phaserPlayedSe = false;
	};

	Game_Player.prototype.phaserInputOk = function( cfg ) {
		if ( cfg.mode === 'walk' ) return true;
		if ( cfg.mode === 'customKey' ) return Input.isPressed( 'eventPhaserKey_' + cfg.key );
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
		var target = $gameMap.eventsXyNt( fx, fy ).find( function( e ) {
			return e.isNormalPriority() && e._activePhaser;
		} );

		if ( target && this.phaserInputOk( target._activePhaser ) ) {
			this._phaserFrames++;
		} else {
			this._phaserFrames = 0;
			this._phaserPlayedSe = false;
		}
	};

	var _Game_Player_isCollidedWithEvents = Game_Player.prototype.isCollidedWithEvents;
	Game_Player.prototype.isCollidedWithEvents = function( x, y ) {
		var solidList = $gameMap.eventsXyNt( x, y ).filter( function( e ) {
			return e.isNormalPriority();
		} );
		if ( solidList.length === 0 ) return false;

		var allCanPass = solidList.every( function( e ) {
			var c = e._activePhaser;
			return c && this.phaserInputOk( c ) && this._phaserFrames >= c.frames;
		}, this );

		if ( allCanPass ) {
			if ( !this._phaserPlayedSe ) {
				this._phaserPlayedSe = true;
				var se = solidList[ 0 ]._activePhaser.se;
				if ( se && se.name ) AudioManager.playSe( se );
			}
			return false;
		}
		return _Game_Player_isCollidedWithEvents.call( this, x, y );
	};

} )();