import {playerPortraitPanel} from "./argon/panels/playerPortraitPanel.mjs";
import {weaponSets} from "./argon/weaponSets.mjs";
import {drawerPanel} from "./argon/panels/drawerPanel.mjs";
import {movementHud} from "./argon/movementHud.mjs";
import {buttonHud} from "./argon/buttonHud.mjs";
import {registerSettings} from "./settings.mjs";
import {panels} from "./argon/panels/panels.mjs";
import {getTokenDocument} from "./util.mjs";

export const BaseModuleName = "enhancedcombathud";
export const ModuleName = "enhancedcombathud-pf1";

Hooks.on("argonInit", (CoreHUD) => {
    CoreHUD.definePortraitPanel(playerPortraitPanel(CoreHUD.ARGON));
    CoreHUD.defineDrawerPanel(drawerPanel(CoreHUD.ARGON));
    CoreHUD.defineMainPanels(panels(CoreHUD.ARGON));
    CoreHUD.defineMovementHud(movementHud(CoreHUD.ARGON));
    CoreHUD.defineButtonHud(buttonHud(CoreHUD.ARGON));
    CoreHUD.defineWeaponSets(weaponSets(CoreHUD.ARGON));
    CoreHUD.defineSupportedActorTypes(["character", "npc"]);
});

Hooks.once("init", registerSettings);

export const templates = {
    StatBlock: `modules/${ModuleName}/templates/StatBlocks.hbs`
};

// Foundry clears the movement history on turn changes without triggering "updateToken", so Argon does not notice.
Hooks.on("recordToken", (tokenDocument) => {
    const movement = ui.ARGON?.components?.movement;
    if (!movement || getTokenDocument(movement.token) !== tokenDocument) return;
    if (!movement.element.querySelector(".movement-spaces")) return;
    movement.updateMovement();
});

// Spell points are stored on the spellcasting item, which is not tied to any button.
Hooks.on("updateItem", (item) => {
    if (item.type !== "spellcasting" || !item.actor || item.actor !== ui.ARGON?._actor) return;
    for (const panel of ui.ARGON.components.main ?? []) {
        for (const button of panel._buttons ?? []) {
            button.updateSpellPoints?.();
            for (const child of button.panel?._buttons ?? []) child.updateSpellPoints?.();
        }
    }
});

// Whether maneuvers are disabled for an actor decides which buttons exist, so the buttons have to be created again.
Hooks.on("updateActor", (actor, changes) => {
    if (actor !== ui.ARGON?._actor || !foundry.utils.hasProperty(changes, "system.config")) return;
    ui.ARGON.refresh();
});

// Switching between hit points and wounds & vigor does not update the actor.
for (const hook of ["createSetting", "updateSetting"]) {
    Hooks.on(hook, (setting) => {
        if (setting.key === "pf1.healthConfig" && ui.ARGON?._actor) ui.ARGON.components.portrait?.refresh();
    });
}

// Movement is only recorded for tokens that are part of the combat, which is displayed instead of the movement.
for (const hook of ["createCombatant", "deleteCombatant", "createCombat", "updateCombat", "deleteCombat"]) {
    Hooks.on(hook, () => {
        const movement = ui.ARGON?.components?.movement;
        if (!movement?.element?.querySelector(".movement-spaces")) return;
        if (movement.element.classList.contains("untracked") === movement.isTracked) movement.updateMovement();
    });
}

// Conditions and buffs can change the movement mode or speed without updating the token.
const refreshMovement = foundry.utils.debounce(() => ui.ARGON?.components?.movement?.refreshSpeed(), 100);
for (const hook of ["updateActor", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "updateItem"]) {
    Hooks.on(hook, (document) => {
        const actor = document instanceof Actor ? document : document.actor ?? document.parent;
        if (actor && actor === ui.ARGON?._actor) refreshMovement();
    });
}
