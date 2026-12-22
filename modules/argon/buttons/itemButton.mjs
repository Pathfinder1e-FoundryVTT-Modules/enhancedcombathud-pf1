import {
    configLabel,
    getTokenDocument,
    inherit,
    isUnchainedActionEconomy,
    renderAttackString,
    renderCriticalChanceString,
    renderTemplateString,
    useAction,
    useUnchainedAction
} from "../../util.mjs";
import {ModuleName} from "../../ech-pf1.mjs";

// Activation types spending an action of another type
const ACTION_TYPES = {
    attack: "standard",
    round: "full",
    immediate: "swift"
};

const UNCHAINED_ACTION_TYPES = {
    attack: "action",
    aoo: "reaction"
};

export function itemButton(ARGON) {
    return class Pathfinder1eItemButton extends ARGON.MAIN.BUTTONS.ItemButton {
        constructor(args) {
            super(args);
            // Argon creates buttons for items pinned to the bar without a parent
            this._parent = args.parent ?? null;
        }

        get label() {
            return this.item?.name ?? "";
        }

        get icon() {
            return this.item?.img ?? "";
        }

        get isUnchained() {
            return inherit(this, "isUnchained") ?? isUnchainedActionEconomy();
        }

        get actionType() {
            const inherited = inherit(this, "actionType");
            if (inherited) return inherited;

            const type = this.item?.defaultAction?.activation?.type;
            return (this.isUnchained ? UNCHAINED_ACTION_TYPES : ACTION_TYPES)[type] ?? type;
        }

        get actionCost() {
            return this.isUnchained ? (this.item?.defaultAction?.activation?.cost ?? 1) : 1;
        }

        get isValid() {
            if (!this.item) {
                return true;
            }

            if (["weapon", "equipment"].includes(this.item.type)) {
                if (!this.item.system.equipped) return false;
            }

            return true;
        }

        get hasTooltip() {
            return true;
        }

        async getTooltipData() {
            const item = this.item;
            if (!item) {
                return null;
            }

            const {system} = item;
            const action = item.defaultAction;
            const rollData = action?.getRollData() ?? item.getRollData();
            const identified = system.identified !== false;

            const title = identified ? item.name : (system.unidentified?.name || game.i18n.localize("PF1.Unidentified.Label"));
            const description = (identified ? system.description?.value : system.description?.unidentified) || "";
            const footerText = (identified ? system.description?.summary : null) || "";

            let subtitle = null;
            const details = [];
            const properties = [];
            let propertiesLabel = null;

            const addDetail = (label, value) => {
                if (value === null || value === undefined || value === "") return;
                details.push({label: game.i18n.localize(label), value});
            };
            const addProperty = (label) => {
                if (label) properties.push({label});
            };

            switch (item.type) {
                case "spell": {
                    subtitle = configLabel(pf1.config.spellSchools[system.school]);
                    propertiesLabel = game.i18n.localize("PF1.DescriptorPlural");
                    system.descriptors?.names?.forEach(addProperty);

                    addDetail("PF1.Subschool", system.subschool?.names?.join(", "));
                    addDetail("PF1.SpellComponents.Short", system.getComponents({compact: true}).join(", "));
                    addDetail("PF1.Effect.one", action?.effect);
                    break;
                }

                case "feat":
                    subtitle = configLabel(pf1.config.abilityTypes[system.abilityType]);
                    break;

                case "weapon":
                case "attack":
                    subtitle = system.weaponGroups?.names?.join(", ");
                    propertiesLabel = game.i18n.localize("PF1.WeaponProperties");

                    for (const property of system.properties ?? []) {
                        addProperty(configLabel(pf1.config.weaponProperties[property]) || property);
                    }

                    if (system.masterwork) addProperty(game.i18n.localize("PF1.Masterwork"));
                    if (system.isBroken || system.broken) addProperty(game.i18n.localize("PF1.Broken"));

                    for (const [alignment, active] of Object.entries(system.alignments ?? {})) {
                        if (active) addProperty(configLabel(pf1.config.damageResistances[alignment]));
                    }

                    if (system.normalMaterial) {
                        addProperty(pf1.registry.materials.get(system.normalMaterial)?.name ?? system.normalMaterial);
                    }

                    if (system.enh || system.material?.addon?.has("magic")) {
                        addProperty(game.i18n.localize("PF1.Materials.Types.magic") + (system.enh ? ` (+${system.enh})` : ""));
                    }

                    if (system.material?.addon?.has("epic")) {
                        addProperty(game.i18n.localize("PF1.Materials.Types.epic"));
                    }
                    break;

                case "equipment": {
                    subtitle = system.subType === "wondrous"
                        ? configLabel(pf1.config.equipmentSlots.wondrous[system.slot])
                        : configLabel(pf1.config.equipmentTypes[system.subType]);

                    const armor = system.armor;
                    if (armor?.value) {
                        const bonus = armor.value + (armor.enh || 0);
                        addDetail("PF1.AC.Abbr", (bonus < 0 ? "" : "+") + bonus);
                        addDetail("PF1.MaxDex.Abbr", armor.dex ?? "-");
                        addDetail("PF1.ACP.Label", armor.acp ? `-${armor.acp}` : "0");
                    }
                    break;
                }
            }

            if (action) {
                const labels = action.getLabels({rollData});

                if (action.hasAttack) {
                    addDetail("PF1.AttackRollBonus", renderAttackString(action, rollData));
                    addDetail("PF1.Critical.Range", renderCriticalChanceString(action));
                    if (action.touch) addDetail("PF1.TouchAttack", game.i18n.localize("PF1.Yes"));
                }

                if (action.hasDamage) {
                    addDetail(
                        action.isHealing ? "PF1.Heal.Label" : "PF1.Damage.Label",
                        pf1.utils.formula.actionDamage(action, {simplify: false, strict: false})
                    );
                }

                if (action.hasTemplate) addDetail("PF1.Area.Template", renderTemplateString(action, rollData));

                addDetail("PF1.Range.Label", labels.range);
                if (action.minRange > 0) {
                    const unit = pf1.utils.convertDistance(0)[1];
                    addDetail("PF1.Range.Min", `${action.minRange} ${configLabel(pf1.config.measureUnitsShort[unit]) || unit}`);
                }

                addDetail("PF1.Target.many", labels.targets);
                addDetail("PF1.Duration", labels.duration);
                if (action.hasSave) addDetail("PF1.Save", `${labels.saveType} ${labels.save}`);
            }

            if (item.type === "spell" && system.sr) {
                addDetail("PF1.SpellResistance.Label", game.i18n.localize("PF1.Yes"));
            }

            const TextEditor = foundry.applications.ux.TextEditor.implementation;
            const enrichOptions = {rollData, relativeTo: item};

            return {
                title,
                description: await TextEditor.enrichHTML(description, enrichOptions),
                subtitle,
                details,
                properties,
                propertiesLabel,
                footerText: await TextEditor.enrichHTML(footerText, enrichOptions)
            }
        }

        get quantity() {
            const item = this.item;
            if (!item) return null;

            if (item.type === "spell") {
                const {system} = item;
                const spellbook = system.getProfile()?.system;

                if (system.atWill || !spellbook) return null;
                if (system.usesSpellPoints) return system.getDefaultChargeCost();
                if (system.level === 0 && !spellbook.cantrips.limited) return null;
                if (spellbook.spontaneous) return null;
            }

            if (!item.isCharged || !Number.isFinite(item.charges)) return null;

            const cost = item.defaultAction?.getChargeCostSync()?.total;
            return Math.floor(item.charges / (cost > 0 ? cost : 1));
        }

        async _onLeftClick(event) {
            const item = this.item;
            if (!item) return;
            this._clearReach();

            // Actions cannot be determined after use, as the item might have been consumed
            const {isUnchained, actionType, actionCost} = this;

            const result = await item.use({token: getTokenDocument(this.token) ?? undefined});
            // Use has been cancelled or was not possible
            if (!result || result.error) return;

            if (isUnchained) useUnchainedAction(actionType, actionCost);
            else useAction(actionType);
        }

        /**
         * Argon replaces the regular mouse enter listener with this one if tooltips are enabled.
         */
        async _onTooltipMouseEnter(event, locked) {
            this._onMouseEnter(event);
            return super._onTooltipMouseEnter(event, locked);
        }

        async _onMouseEnter(event) {
            super._onMouseEnter(event);

            const action = this.item?.defaultAction;
            const token = getTokenDocument(this.token)?.object;
            if (!action || !token || !game.settings.get(ModuleName, "ShowActionReachOnCanvas")) return;

            this._isHovered = true;
            await pf1.canvas.attackReach.render(token, action);
            if (!this._isHovered) pf1.canvas.attackReach.clear();
        }

        async _onMouseLeave(event) {
            super._onMouseLeave(event);
            this._clearReach();
        }

        _clearReach() {
            if (!this._isHovered) return;
            this._isHovered = false;
            pf1.canvas.attackReach.clear();
        }
    }
}
