import {templates} from "../../ech-pf1.mjs";
import {getTokenDocument, ucFirst} from "../../util.mjs";

export function playerPortraitPanel(ARGON) {
    return class Pathfinder1ePortraitPanel extends ARGON.PORTRAIT.PortraitPanel {
        get usesWoundsVigor() {
            return game.settings.get("pf1", "healthConfig").getActorConfig(this.actor).rules.useWoundsAndVigor;
        }

        /**
         * Attributes displayed by the token bars. Bars configured for the health rules that are not in use
         * are replaced by their counterpart. Wounds use the second bar if it is not used otherwise.
         */
        get barAttributes() {
            const token = getTokenDocument(this.token);
            const bars = {bar1: token?.bar1?.attribute || null, bar2: token?.bar2?.attribute || null};
            const health = ["attributes.hp", "attributes.vigor", "attributes.wounds"];
            if (!Object.values(bars).some(attribute => health.includes(attribute))) return bars;

            if (this.usesWoundsVigor) {
                for (const key in bars) if (bars[key] === "attributes.hp") bars[key] = "attributes.vigor";
                if (bars.bar1 === bars.bar2) bars.bar2 = null;
                if (!Object.values(bars).includes("attributes.wounds")) {
                    if (!bars.bar2) bars.bar2 = "attributes.wounds";
                    else if (!bars.bar1) bars.bar1 = "attributes.wounds";
                }
            }
            else {
                for (const key in bars) if (health.includes(bars[key])) bars[key] = "attributes.hp";
                if (bars.bar1 === bars.bar2) bars.bar2 = null;
            }

            return bars;
        }

        get description() {
            switch (this.actor.type) {
                case "character":
                    const classes = this.actor.items.filter(item => item.type === "class" && item.system.level > 0);
                    return classes.map(cClass => `${cClass.name} (${game.i18n.localize("PF1.Level")} ${cClass.system.level})`).join("/");

                case "npc": {
                    const {cr, mythicTier} = this.actor.system.details;
                    const fractions = {8: "1/8", 6: "1/6", 4: "1/4", 3: "1/3", 2: "1/2"};
                    const crLabel = cr?.total > 0 && cr.total < 1 ? (fractions[Math.round(1 / cr.total)] ?? cr.total) : cr?.total;

                    const ratings = [];
                    if (crLabel) ratings.push(`${game.i18n.localize("PF1.CR.Abbr")} ${crLabel}`);
                    if (mythicTier) ratings.push(`${game.i18n.localize("ECHPF1.MR")} ${mythicTier}`);

                    const creatureTypes = this.actor.system.traits.creatureTypes?.names?.join(", ") ?? "";
                    return `${creatureTypes} ${ratings.length ? `(${ratings.join(" ")})` : ""}`.trim();
                }
            }

            return `${this.actor.name}`;
        }

        get isDead() {
            return this.actor?.system.attributes[this.usesWoundsVigor ? 'wounds' : 'hp'].value <= 0;
        }

        _getColor(currentValue, maxValue) {
            const currentPercentage = maxValue > 0 ? Math.clamp(currentValue, 0, maxValue) / maxValue : 0;
            return `rgb(${(1 - currentPercentage / 2) * 256}, ${currentPercentage * 256}, 0)`;
        }

        async getSideStatBlocks() {
            let blocks = {left: [], right: []};

            switch (this.actor.type) {
                case "character":
                case "npc":
                    for (const key of ["normal", "touch", "flatFooted"]) {
                        blocks["right"].push({
                            label: game.i18n.localize(`ECHPF1.Abbr.AC${ucFirst(key)}`),
                            tooltip: game.i18n.localize(`ECHPF1.AC${ucFirst(key)}`),
                            id: key,
                            hidden: key !== "normal",
                            value: this.actor.system.attributes.ac[key]?.total
                        });
                    }

                    for (const key of ["total", "flatFootedTotal"]) {
                        blocks["right"].push({
                            label: game.i18n.localize(`ECHPF1.Abbr.CMD${ucFirst(key)}`),
                            tooltip: game.i18n.localize(`ECHPF1.CMD${ucFirst(key)}`),
                            id: key,
                            hidden: key !== "total",
                            value: this.actor.system.attributes.cmd[key]
                        });
                    }


                    if(this.usesWoundsVigor) {
                        if(this.actor.system.attributes.vigor.temp) {
                            blocks["left"].push({
                                label: game.i18n.localize("PF1.Temporary"),
                                id: "vigor-temp",
                                tooltip: game.i18n.localize("ECHPF1.TemporaryVigor"),
                                value: this.actor.system.attributes.vigor.temp
                            });
                        }
                        blocks["left"].push({
                            label: game.i18n.localize("PF1.Health.Vigor"),
                            id: "vigor",
                            color: this._getColor(this.actor.system.attributes.vigor.value, this.actor.system.attributes.vigor.max),
                            value: `${this.actor.system.attributes.vigor.value}/${this.actor.system.attributes.vigor.max}`
                        });
                        blocks["left"].push({
                            label: game.i18n.localize("PF1.Health.Wounds"),
                            id: "wounds",
                            color: this._getColor(this.actor.system.attributes.wounds.value, this.actor.system.attributes.wounds.max),
                            value: `${this.actor.system.attributes.wounds.value}/${this.actor.system.attributes.wounds.max}`
                        });
                    }
                    else {
                        if(this.actor.system.attributes.hp.temp) {
                            blocks["left"].push({
                                label: game.i18n.localize("PF1.Temporary"),
                                id: "hp-temp",
                                tooltip: game.i18n.localize("ECHPF1.TemporaryHP"),
                                value: this.actor.system.attributes.hp.temp
                            });
                        }
                        blocks["left"].push({
                           label: game.i18n.localize("ECHPF1.HPShort"),
                            id: "hp",
                            tooltip: game.i18n.localize("ECHPF1.HP"),
                            color: this._getColor(this.actor.system.attributes.hp.value, this.actor.system.attributes.hp.max),
                            value: `${this.actor.system.attributes.hp.value}`
                        });
                        if(this.actor.system.attributes.hp.nonlethal) {
                            blocks["left"].push({
                                label: game.i18n.localize("PF1.Nonlethal"),
                                id: "nonlethal",
                                color: "#ff6464",
                                tooltip: game.i18n.localize("ECHPF1.Nonlethal"),
                                value: this.actor.system.attributes.hp.nonlethal
                            });
                        }
                    }

                    break;
            }

            return blocks;
        }

        /**
         * Stat blocks within the regular flow of the portrait, used by the fantasy style only.
         * HP and vigor contain their maximum, as this allows Argon to hide them if they're already shown as a token bar.
         */
        async getStatBlocks() {
            if (!ui.ARGON.isFantasy) return [];

            const {left, right} = await this.getSideStatBlocks();
            const bars = Object.values(this.barAttributes);
            // Temporary health is already part of the health bar
            const inBar = id => id.endsWith("-temp") && bars.includes(`attributes.${id.replace("-temp", "")}`);
            return [...left, ...right].filter(({id}) => !inBar(id)).map(({id, label, color, value}) => [
                {text: label},
                {text: id === "hp" ? `${value}/${this.actor.system.attributes.hp.max}` : value, color: color ?? ""}
            ]);
        }

        /**
         * Argon reads the bars from the token, which does not consider the health rules in use.
         */
        _renderResourceBars() {
            const token = getTokenDocument(this.token);
            if (!token) return super._renderResourceBars();

            const bars = this.barAttributes;
            const getBarAttribute = name => bars[name] ? token.getBarAttribute(name, {alternative: bars[name]}) : null;
            Object.defineProperty(this, "token", {value: {getBarAttribute}, configurable: true});
            try {
                super._renderResourceBars();
            }
            finally {
                delete this.token;
            }

            for (const [name, attribute] of Object.entries(bars)) {
                const element = this.element.querySelector(`.ech-${name}`);
                if (element) this._prepareHealthBar(element, attribute);
            }
        }

        _prepareHealthBar(element, attribute) {
            const labels = {
                "attributes.hp": "ECHPF1.HP",
                "attributes.vigor": "PF1.Health.Vigor",
                "attributes.wounds": "PF1.Health.Wounds"
            };
            if (!labels[attribute]) return;

            const {value, max, temp, nonlethal} = foundry.utils.getProperty(this.actor.system, attribute);
            const tooltip = [`${game.i18n.localize(labels[attribute])}: ${value}/${max}`];
            if (temp) {
                const label = attribute === "attributes.vigor" ? "ECHPF1.TemporaryVigor" : "ECHPF1.TemporaryHP";
                tooltip.push(`${game.i18n.localize(label)}: ${temp}`);
            }

            if (nonlethal > 0) {
                tooltip.push(`${game.i18n.localize("ECHPF1.Nonlethal")}: ${nonlethal}`);
                const overlay = document.createElement("div");
                overlay.classList.add("ech-pf1-nonlethal");
                overlay.style.setProperty("--ech-pf1-nonlethal", `${max > 0 ? Math.clamp(nonlethal / max, 0, 1) * 100 : 100}%`);
                element.prepend(overlay);
            }

            element.classList.toggle("ech-pf1-wounds", attribute === "attributes.wounds");
            element.dataset.tooltip = tooltip.join("<br>");
        }

        async _renderInner(data) {
            await super._renderInner(data);
            if (ui.ARGON.isFantasy) return;

            const sides = await this.getSideStatBlocks();
            const html = await foundry.applications.handlebars.renderTemplate(templates.StatBlock, {sides});
            this.element.insertAdjacentHTML("beforeend", html);
        }
    }
}
