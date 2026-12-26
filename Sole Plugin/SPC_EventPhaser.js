/*:
 * @target MZ
 * @plugindesc Plugin to allow phasing through an event.
 * @author SuperCornball
 *
 * @param useNameBase
 * @text Use Name-Based
 * @desc Activate detection based on the prefix of the event name.
 * @type boolean
 * @default true
 *
 * @param includePrefixes
 * @parent useNameBase
 * @text Include Prefixes
 * @desc A list of event name prefixes that can be passed through.
 * @type string[]
 * @default ["NPC_"]
 *
 * @param excludePrefixes
 * @parent useNameBase
 * @text Exclude Prefixes
 * @desc A list of event name prefixes that are excluded so that the event remains solid.
 * @type string[]
 * @default ["NPC_Stationary_"]
 *
 * @param useCommentBase
 * @text Use Comment-Based
 * @desc Activate detection based on <...> comment tag in Event Page.
 * @type boolean
 * @default true
 *
 * @param commentTag
 * @parent useCommentBase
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
 * @param pushFrames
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
