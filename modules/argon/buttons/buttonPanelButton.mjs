import {
    getCastableSpells,
    getMaxActionCost,
    getSpellcastingProfile,
    getUsedSpellBookIds,
    hasActionOfType,
    inherit,
    ucFirst,
    unique
} from "../../util.mjs";
import {itemButton} from "./itemButton.mjs";
import {specialActionButton} from "./specialActionButton.mjs";
import {ModuleName} from "../../ech-pf1.mjs";
import {accordionPanel, accordionPanelCategory} from "../panels/accordionPanel.mjs";

function buttonPanel(ARGON) {
    return class Pathfinder1eButtonPanel extends ARGON.MAIN.BUTTON_PANELS.ButtonPanel {
        get actionType() {
            return inherit(this, "actionType");
        }

        get colorScheme() {
            return inherit(this, "colorScheme") ?? null;
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }
    }
}

function buttonPanelButton(ARGON) {
    return class Pathfinder1eButtonPanelButton extends ARGON.MAIN.BUTTONS.ButtonPanelButton {
        get id() {
            return this.type;
        }

        get actionType() {
            return inherit(this, "actionType");
        }

        get colorScheme() {
            return inherit(this, "colorScheme") ?? null;
        }

        get maxActions() {
            return getMaxActionCost(this.actionType);
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }

        get isValid() {
            return true;
        }

        get template() {
            return `modules/${ModuleName}/templates/ActionButton.hbs`;
        }
    }
}

export function buttonPanelActionButton(ARGON) {
    return class Pathfinder1eButtonPanelActionButton extends buttonPanelButton(ARGON) {
        constructor({parent, type}) {
            super();
            this.type = type;
            this._parent = parent;
        }

        get label() {
            return game.i18n.localize(`ECHPF1.Actions.${ucFirst(this.type)}`);
        }

        get icon() {
            switch (this.type) {
                case "maneuver":
                    return `modules/${ModuleName}/icons/high-kick.svg`;
                case "aidAnother":
                    return `modules/${ModuleName}/icons/backup.svg`;
                default:
                    return "";
            }
        }

        get actions() {
            switch (this.type) {
                case "maneuver":
                    return [...pf1.registry.actions.maneuver.keys()];
                case "aidAnother":
                    return ["aidAnotherAttack", "aidAnotherDefense"];
                default:
                    return [];
            }
        }

        async _getPanel() {
            const ButtonPanel = buttonPanel(ARGON);
            const SpecialActionButton = specialActionButton(ARGON);

            return new ButtonPanel({
                buttons: this.actions
                    .map(type => new SpecialActionButton({parent: this, type}))
                    .sort((a, b) => a.label.localeCompare(b.label))
            });
        }
    }
}

export function buttonPanelItemButton(ARGON) {
    return class Pathfinder1eButtonPanelItemButton extends buttonPanelButton(ARGON) {
        constructor({parent, type}) {
            super();
            this.type = type;
            this._parent = parent;
        }

        get label() {
            return game.i18n.localize(`ECHPF1.ItemTypes.${ucFirst(this.type)}`);
        }

        get validItems() {
            return this.actor.items.filter(item => {
                if (item.type !== this.type || item.inContainer || !item.canUse) return false;
                if (item.isCharged && !item.charges) return false;

                return hasActionOfType(item, this.actionType, this.maxActions);
            });
        }

        get isValid() {
            return this.validItems.length > 0;
        }

        get icon() {
            switch (this.type) {
                case "consumable":
                    return `modules/${ModuleName}/icons/vial.svg`;

                case "equipment":
                    return `modules/${ModuleName}/icons/gem-chain.svg`;

                case "feat":
                    return "modules/enhancedcombathud/icons/svg/mighty-force.svg";

                default:
                    return "";
            }
        }

        async _getPanel() {
            const ButtonPanel = buttonPanel(ARGON);
            const ItemButton = itemButton(ARGON);

            return new ButtonPanel({
                buttons: this.validItems
                    .map(item => new ItemButton({item}))
                    .sort((a, b) => a.item.name.localeCompare(b.item.name))
            });
        }
    }
}

export function spellbookButtonPanelActionButton(ARGON) {
    return class Pathfinder1eButtonPanelSpellbookButton extends buttonPanelButton(ARGON) {
        constructor({parent, spellbookId}) {
            super();
            this.type = "spell";
            this._parent = parent;
            this.spellbookId = spellbookId;
        }

        get id() {
            return `spell-${this.spellbookId}`;
        }

        /**
         * The profile is recreated on data preparation, so it always needs to be read from the actor.
         */
        get spellbook() {
            return getSpellcastingProfile(this.actor, this.spellbookId);
        }

        get quantity() {
            const spellPoints = this.spellbook?.spellPoints;
            return spellPoints?.enabled ? spellPoints.value : null;
        }

        async getData() {
            const data = await super.getData();
            data.quantity = this.quantity;
            data.hasQuantity = this.quantity !== null;
            return data;
        }

        updateSpellPoints() {
            const element = this.element.querySelector(".quantity-1 > span");
            if (element && this.quantity !== null) element.textContent = this.quantity;
        }

        get label() {
            const spellbook = this.spellbook;
            return spellbook ? `${spellbook.parent.name} [${spellbook.cl.total}]` : "";
        }

        get categories() {
            const spells = this.validItems;
            const spellLevels = unique(spells.map(item => item.system.level)).sort((a, b) => a - b);

            return spellLevels.map(level => ({
                label: game.i18n.localize(`ECHPF1.SpellLevels.${level}`),
                uses: () => this._getSpellLevelUses(level),
                buttons: spells
                    .filter(item => item.system.level === level)
                    .sort((a, b) => a.name.localeCompare(b.name))
            }));
        }

        /**
         * Only spontaneous casters share their uses between all spells of the same level.
         */
        _getSpellLevelUses(level) {
            const spellbook = this.spellbook;
            const {value, max} = spellbook?.levels?.[level] ?? {};
            if (!level || !spellbook?.spontaneous || spellbook.spellPoints.enabled || !Number.isFinite(value)) {
                return {value: null, max: null};
            }
            if (max === Infinity) return {value: Infinity, max: Infinity};

            return {value, max: Math.max(max || 0, value)};
        }

        get validItems() {
            return getCastableSpells(this.actor, this.spellbookId, this.actionType, this.maxActions);
        }

        get isValid() {
            return this.validItems.length > 0;
        }

        get icon() {
            return "modules/enhancedcombathud/icons/svg/spell-book.svg";
        }

        async _getPanel() {
            const ItemButton = itemButton(ARGON);
            const AccordionPanel = accordionPanel(ARGON);
            const AccordionPanelCategory = accordionPanelCategory(ARGON);

            return new AccordionPanel({
                accordionPanelCategories: this.categories
                    .map(category => new AccordionPanelCategory({
                        ...category,
                        buttons: category.buttons.map(item => new ItemButton({item}))
                    }))
            });
        }
    }
}

export function spellButtonPanelActionButton(ARGON) {
    return class Pathfinder1eButtonPanelSpellButton extends buttonPanelButton(ARGON) {
        constructor({parent}) {
            super();
            this.type = "spell";
            this._parent = parent;
        }

        get label() {
            return game.i18n.localize("ECHPF1.ItemTypes.Spell");
        }

        get validSpellbooks() {
            return getUsedSpellBookIds(this.actor)
                .filter(id => getCastableSpells(this.actor, id, this.actionType, this.maxActions).length > 0);
        }

        get isValid() {
            return this.validSpellbooks.length > 0;
        }

        get icon() {
            return "modules/enhancedcombathud/icons/svg/spell-book.svg";
        }

        async _getPanel() {
            const ButtonPanel = buttonPanel(ARGON);
            const SpellbookButtonPanelItemButton = spellbookButtonPanelActionButton(ARGON);

            return new ButtonPanel({
                buttons: this.validSpellbooks
                    .map(spellbookId => new SpellbookButtonPanelItemButton({parent: this, spellbookId}))
            });
        }
    }
}
