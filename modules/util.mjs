import {ModuleName} from "./ech-pf1.mjs";

export function ucFirst(string) {
    return string ? string.charAt(0).toUpperCase() + string.slice(1) : '';
}

export function unique(array) {
    return Array.from(new Set(array));
}

/**
 * Read a property from the closest ancestor component defining it.
 */
export function inherit(component, property) {
    let parent = component.parent;
    while (parent) {
        const value = parent[property];
        if (value !== undefined && value !== null) return value;
        parent = parent.parent;
    }
}

/**
 * Argon may hold on to either a token placeable or a token document.
 */
export function getTokenDocument(token) {
    return token?.document ?? token ?? null;
}

/**
 * Get the label of a PF1 config entry, which is either a string or an object containing the label.
 */
export function configLabel(entry) {
    const label = typeof entry === "object" ? (entry?.label ?? entry?._label ?? entry?.long) : entry;
    return label ? game.i18n.localize(label) : "";
}

export function isUnchainedActionEconomy() {
    return game.settings.get("pf1", "unchainedActionEconomy");
}

export function getSpellcastingProfile(actor, profileId) {
    return actor?.system.spells?.[profileId] ?? null;
}

export function getUsedSpellBookIds(actor) {
    return Object.keys(actor?.system.spells ?? {});
}

export function getMaxActionCost(actionType) {
    return actionType === "action" ? game.settings.get(ModuleName, "UnchainedActions") : 1;
}

/**
 * Does the item have any action that can be performed with the given action type?
 */
export function hasActionOfType(item, actionType, maxActions = 1) {
    return item.actions?.some(({activation}) => activation?.type === actionType && (activation.cost ?? 1) <= maxActions) ?? false;
}

/**
 * Spells of a spellcasting profile that are currently castable using the given action type.
 */
export function getCastableSpells(actor, profileId, actionType, maxActions) {
    const profile = getSpellcastingProfile(actor, profileId);
    if (!profile) return [];

    return actor.itemTypes.spell.filter(item => {
        if (item.system.profile !== profileId || !item.canUse) return false;

        // Spontaneous and spell point casters need to know the spell
        if (!item.system.atWill && profile.spontaneous && !item.system.preparation?.value) return false;

        return hasActionOfType(item, actionType, maxActions);
    });
}

function getPanelsByActionType() {
    const panels = {};
    for (const panel of ui.ARGON.components.main ?? []) {
        if (panel.actionType) panels[panel.actionType] = panel;
    }
    return panels;
}

/**
 * Both functions for using actions return the actions that have actually been spent, for use with `refundActions`.
 */
export function useUnchainedAction(actionType, actionCost = 1) {
    // Panels may be missing, as they can be disabled in the settings
    const panel = getPanelsByActionType()[actionType];
    if (!panel) return {};

    switch (actionType) {
        case "action":
            panel.actionsUsed += actionCost;
            panel.updateActionUse();
            break;

        case "reaction":
            panel.isActionUsed = true;
            panel.updateActionUse();
            break;
    }

    return {[actionType]: actionCost};
}

export function useAction(actionType, nest = true) {
    const panels = getPanelsByActionType();
    const used = {};
    const markUsed = (type) => {
        const panel = panels[type];
        if (!panel || panel.isActionUsed) return;
        panel.isActionUsed = true;
        panel.updateActionUse();
        used[type] = 1;
    };

    switch (actionType) {
        case "standard":
            markUsed("standard");
            if (nest) markUsed("full");
            break;

        case "move":
            // A second move action takes the place of the standard action
            if (panels.move?.isActionUsed) markUsed("standard");
            else markUsed("move");
            if (nest) markUsed("full");
            break;

        case "swift":
            markUsed("swift");
            break;

        case "full":
            markUsed("full");
            if (nest) {
                markUsed("move");
                markUsed("standard");
            }
            break;
    }

    return used;
}

export function refundActions(actions = {}) {
    const panels = getPanelsByActionType();

    for (const [type, cost] of Object.entries(actions)) {
        const panel = panels[type];
        // A full-round action stays unavailable while one of its parts is still spent
        if (!panel || (type === "full" && ["move", "standard"].some(part => !actions[part] && panels[part]?.isActionUsed))) continue;

        if (type === "action") panel.actionsUsed = Math.max(panel.actionsUsed - cost, 0);
        else panel.isActionUsed = false;
        panel.updateActionUse();
    }
}

export async function createBuff(actor, buffId) {
    const buffs = {
        totalDefense: {
            name: game.i18n.localize("ECHPF1.Buffs.Names.TotalDefense"),
            type: "buff",
            img: "systems/pf1/icons/feats/shield-master.jpg",
            system: {
                description: {
                    value: game.i18n.localize("ECHPF1.Buffs.Descriptions.TotalDefense")
                },
                changes: {
                    ntuwfvbl: {
                        _id: "ntuwfvbl",
                        formula: "ifelse(gte(@skills.acrobatics.rank, 3), 6, 4)",
                        operator: "add",
                        target: "ac",
                        type: "dodge"
                    }
                },
                contextNotes: {
                    tdnote01: {
                        text: game.i18n.localize("ECHPF1.Buffs.ContextNotes.TotalDefense1"),
                        target: "ac"
                    },
                    tdnote02: {
                        text: game.i18n.localize("ECHPF1.Buffs.ContextNotes.TotalDefense2"),
                        target: "attack"
                    }
                },
                tag: "totalDefense",
                subType: "temp",
                duration: {value: "1", units: "round"}
            }
        },
        fightingDefensively: {
            name: game.i18n.localize("ECHPF1.Buffs.Names.FightingDefensively"),
            type: "buff",
            img: "systems/pf1/icons/feats/shield-master.jpg",
            system: {
                description: {
                    value: game.i18n.localize("ECHPF1.Buffs.Descriptions.FightingDefensively")
                },
                changes: {
                    zmpj4gpd: {
                        _id: "zmpj4gpd",
                        formula: "ifelse(gte(@skills.acrobatics.rank, 3), 3, 2)",
                        operator: "add",
                        target: "ac",
                        type: "dodge"
                    },
                    osyl628w: {
                        _id: "osyl628w",
                        formula: "-4",
                        operator: "add",
                        target: "attack",
                        type: "untyped"
                    }
                },
                tag: "fightingDefensively",
                subType: "temp",
                duration: {value: "1", units: "round"}
            }
        }
    };

    const buff = buffs[buffId];
    if (!buff) {
        return null;
    }
    const [created] = await actor.createEmbeddedDocuments("Item", [buff]);
    return created ?? null;
}

export function renderAttackString(action, rollData) {
    return action.getAttacks({full: true, resolve: true, conditionals: true, bonuses: true, rollData})
        .map((attack) => {
            const value = Math.floor(attack.bonus);
            return (value < 0 ? "" : "+") + value;
        }).join('/');
}

export function renderCriticalChanceString(action) {
    const {critRange, critMult} = action;
    if (!critRange || !critMult) return null;

    return (critRange === 20 ? "20" : `${critRange}-20`) + 'x' + critMult;
}

export function renderTemplateString(action, rollData) {
    const {type, size} = action.areaTemplate;
    const label = game.i18n.localize(`PF1.Area.Types.${type}`);
    const [distance, unit] = pf1.utils.convertDistance(RollPF.safeRollSync(size, rollData).total);
    return `${label} ${distance} ${configLabel(pf1.config.measureUnitsShort[unit]) || unit}`;
}
