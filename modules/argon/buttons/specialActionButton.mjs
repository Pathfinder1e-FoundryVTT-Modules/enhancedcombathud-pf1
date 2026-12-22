import {createBuff, getTokenDocument, inherit, ucFirst, useAction, useUnchainedAction} from "../../util.mjs";
import {ModuleName} from "../../ech-pf1.mjs";

export function specialActionButton(ARGON) {
    return class Pathfinder1eSpecialActionButton extends ARGON.MAIN.BUTTONS.ActionButton {
        constructor({parent, type}) {
            super();
            this.type = type;
            this._parent = parent;
        }

        get id() {
            return this.type;
        }

        get actionType() {
            return inherit(this, "actionType");
        }

        /**
         * The combat maneuver of the system used by this button, if any. Modules can register additional maneuvers.
         */
        get maneuver() {
            return pf1.registry.actions.maneuver.get(this.type);
        }

        get label() {
            const key = `ECHPF1.Actions.${ucFirst(this.type)}`;
            if (this.maneuver && !game.i18n.has(key)) return this.maneuver.name;
            return game.i18n.localize(key);
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }

        get isValid() {
            return true;
        }

        get hasTooltip() {
            return this.type !== "none";
        }

        get actionCost() {
            if (!this.isUnchained) {
                return 1;
            }

            // The cost of maneuvers comes from the system. Grapple has no fixed cost there, as it depends on the situation.
            const activation = this.maneuver?.activation?.unchained;
            if (activation?.type === "action") {
                return activation.cost || 1;
            }

            switch (this.type) {
                case "grapple":
                case "totalDefense":
                    return 2;

                default:
                    return 1;
            }
        }

        async getTooltipData() {
            if(this.type === "none") {
                return null;
            }

            const descriptionKey = `ECHPF1.ActionDescriptions.${ucFirst(this.type)}`;
            const description = this.maneuver && !game.i18n.has(descriptionKey) ? "" : game.i18n.localize(descriptionKey);

            return {
                title: this.label,
                description: await foundry.applications.ux.TextEditor.implementation.enrichHTML(description),
                subtitle: this.maneuver ? game.i18n.localize("ECHPF1.CombatManeuver") : null,
                details: null,
                properties: null,
                propertiesLabel: null,
                footerText: null
            }
        }

        get icon() {
            switch (this.type) {
                case "meleeAttack":
                    return "modules/enhancedcombathud/icons/svg/crossed-swords.svg";
                case "rangedAttack":
                    return "icons/svg/target.svg";
                case "feint":
                    return `modules/${ModuleName}/icons/return-arrow.svg`;
                case "bullRush":
                    return `modules/${ModuleName}/icons/bull.svg`;
                case "dirtyTrick":
                    return `modules/${ModuleName}/icons/cloak-dagger.svg`;
                case "disarm":
                    return `modules/${ModuleName}/icons/drop-weapon.svg`;
                case "drag":
                    return `modules/${ModuleName}/icons/pull.svg`;
                case "overrun":
                    return `modules/${ModuleName}/icons/giant.svg`;
                case "steal":
                    return `modules/${ModuleName}/icons/snatch.svg`;
                case "grapple":
                    return `modules/${ModuleName}/icons/grab.svg`;
                case "reposition":
                    return `modules/${ModuleName}/icons/move.svg`;
                case "sunder":
                    return `modules/${ModuleName}/icons/hammer-break.svg`;
                case "trip":
                    return `modules/${ModuleName}/icons/falling.svg`;
                case "dropProne":
                    return `modules/${ModuleName}/icons/save-arrow.svg`;
                case "drawSheathe":
                    return `modules/${ModuleName}/icons/switch-weapon.svg`;
                case "standUp":
                    return `modules/${ModuleName}/icons/up-card.svg`;
                case "withdraw":
                    return `modules/${ModuleName}/icons/exit-door.svg`;
                case "coupDeGrace":
                    return `modules/${ModuleName}/icons/backstab.svg`;
                case "totalDefense":
                    return `modules/${ModuleName}/icons/shield.svg`;
                case "fightingDefensively":
                    return `modules/${ModuleName}/icons/shield-bash.svg`;
                case "dropItem":
                case "dropWeapon":
                    return `modules/${ModuleName}/icons/drop-weapon.svg`;
                case "aidAnotherAttack":
                    return `modules/${ModuleName}/icons/sword-clash.svg`;
                case "aidAnotherDefense":
                    return `modules/${ModuleName}/icons/shield-bash.svg`;
                default:
                    return this.maneuver?.img ?? "";
            }
        }

        async _onLeftClick(event) {
            const token = getTokenDocument(this.token) ?? undefined;

            if (this.maneuver) {
                const result = await this.actor.rollAttack({maneuver: this.type, token});
                if (!result || result.error) return;
            }

            switch (this.type) {
                case "none":
                    return;

                case "feint":
                    // Rolls return nothing if they have been cancelled
                    if (!await this.actor.rollSkill("bluff", {token})) return;
                    break;

                case "meleeAttack":
                case "rangedAttack": {
                    const result = await this.actor.rollAttack({ranged: this.type === "rangedAttack", token});
                    if (!result || result.error) return;
                    break;
                }

                case "dropProne":
                    await this.actor.setConditions({prone: true});
                    break;

                case "standUp":
                    await this.actor.setConditions({prone: false});
                    break;

                case "totalDefense":
                case "fightingDefensively": {
                    const buff = this.actor.itemTypes.buff.find(item => item.system.tag === this.type)
                        ?? await createBuff(this.actor, this.type);
                    await buff?.setActive(true);
                    break;
                }
            }

            if (this.isUnchained) {
                useUnchainedAction(this.actionType, this.actionCost);
            } else {
                useAction(this.actionType);
            }
        }

        get colorScheme() {
            return inherit(this, "colorScheme") ?? null;
        }
    }
}
