import test from "node:test";
import assert from "node:assert/strict";
import {translate} from "../js/i18n/locale.js";
test("known labels translate only for Spanish",()=>{assert.equal(translate("Chicken","es"),"Pollo");assert.equal(translate("Chicken","en"),"Chicken");assert.equal(translate("custom menu item","es"),"custom menu item");});
test("does not modify canonical codes",()=>{assert.equal(translate("lunch","es"),"lunch");assert.equal(translate("count","es"),"count");assert.equal(translate("yes","es"),"yes");});
