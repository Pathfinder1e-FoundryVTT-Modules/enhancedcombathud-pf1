import {drawerButton} from "../buttons/drawerButton.mjs";
import {configLabel, getTokenDocument} from "../../util.mjs";

export function drawerPanel(ARGON) {
    return class Pathfinder1eDrawerPanel extends ARGON.DRAWER.DrawerPanel {
        get rollOptions() {
            return {token: getTokenDocument(this.token) ?? undefined};
        }

        _createButton(label, value, onClick) {
            const DrawerButton = drawerButton(ARGON);

            return new DrawerButton([
                {label, onClick},
                {
                    label: value,
                    onClick,
                    style: "display: flex; justify-content: flex-end;"
                }
            ]);
        }

        _createSkillButton({id, item}, prefix = "") {
            return this._createButton(
                prefix + foundry.utils.escapeHTML(item.name),
                item.system.mod,
                () => this.actor.rollSkill(id, this.rollOptions)
            );
        }

        get categories() {
            const actor = this.actor;
            // Every entry is displayed as its own tab. The classic style has no space for more than an icon per tab.
            const createCategory = (label, icon, buttons) => ({
                title: label,
                icon: ui.ARGON.isFantasy ? null : icon,
                categories: [{
                    gridCols: "7fr 2fr",
                    captions: [
                        {label: game.i18n.localize(label)},
                        {label: game.i18n.localize("PF1.Roll.Label")}
                    ],
                    buttons
                }]
            });

            return [
                createCategory("PF1.Attributes", "fa-solid fa-dumbbell", ["str", "dex", "con", "int", "wis", "cha"].map(ability =>
                    this._createButton(
                        configLabel(pf1.config.abilities[ability]),
                        actor.system.abilities[ability].total ?? "-",
                        () => actor.system.rollAbility(ability, this.rollOptions)
                    )
                )),
                createCategory("PF1.SavingThrow.many", "fa-solid fa-shield-halved", ["fort", "ref", "will"].map(save =>
                    this._createButton(
                        configLabel(pf1.config.savingThrows[save]),
                        actor.system.attributes.savingThrows[save].total,
                        () => actor.rollSavingThrow(save, this.rollOptions)
                    )
                )),
                // TODO: Thin out or remove the skill buttons, they're massive
                createCategory("PF1.Skill.many", "fa-solid fa-graduation-cap", actor.getSkillTree({sort: true, sets: false}).flatMap(skill => [
                    this._createSkillButton(skill),
                    ...skill.children.map(subSkill => this._createSkillButton(subSkill, "- "))
                ]))
            ];
        }
    }
}
