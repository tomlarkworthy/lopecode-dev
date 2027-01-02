# Lopecode Chrome Driver: privacy policy

Last changed 2027-01-02.

Lopecode Chrome Driver is a Chrome extension. It lets an AI agent that you connect read, click and type in the Chrome tabs and sites that you allow. It is made by Tom Larkworthy as part of [Lopecode](https://github.com/tomlarkworthy/lopecode). It is free and has no ads.

## What the extension sends, and where

| data | when | where it goes |
|---|---|---|
| Sign-in tokens | when you sign in. You type your atproto handle on cloudbrain.social, not in the extension | the tokens stay in the extension's storage on your computer and are sent only to cloudbrain.social |
| The title, text, links, form fields and address of a tab you allowed | only when your AI asks for them with a tool call | through cloudbrain.social to the AI agent that you connected to your CloudBrain address |
| The result of a click, typing, or a script your AI ran in that tab | the same | the same |

The extension reads only the tabs you allowed, and in each tab only the sites you allowed there. If an allowed tab goes to another site, calls are refused until you allow that site too. In an allowed tab, a script your AI runs can use what you have let that site use in Chrome, such as your clipboard or microphone. While your AI works in a tab, Chrome shows the bar "Lopecode Chrome Driver started debugging this browser". You end all access with **Stop** or **Sign out** in the panel, or by cancelling that bar.

The panel holds an editable notebook. If you pair that notebook with an AI agent on your own computer (Lopecode's pairing), the same data goes directly to that local agent, not through cloudbrain.social.

## Your AI can run code in the panel

This is off unless you tick **Let your AI change this panel**. While it is ticked, the AI agent that you connected can run code in the panel's notebook and change it, and reads what that code returns. The code comes through cloudbrain.social. It runs in a sandboxed page: it reaches a tab only under the limits above and never gets your sign-in tokens. It can open windows and load images from any address, as the notebook always could, so it can send what it has read elsewhere. Through a tab you allowed, it can also read and replace what your clipboard holds. The sandboxed page itself cannot use your microphone. The log shows each call. Unticking the box reloads the notebook and drops the changes.

## What CloudBrain keeps

CloudBrain (cloudbrain.social) passes each call to the extension and passes the answer back. Its published references say:

- it keeps no argument, result or page content of a call ([brain-x-tabs reference](https://cloudbrain.social/xrpc/social.cloudbrain.getSource?worker=brain-x-tabs&part=reference), [brain-x-my reference](https://cloudbrain.social/xrpc/social.cloudbrain.getSource?worker=brain-x-my&part=reference));
- it keeps your atproto DID, the services you added, and a count of your calls per day, for the daily limit;
- for each connection (an AI app or the extension) it keeps your DID, the app's name and address, its times, and hashes of its tokens ([kernel reference](https://cloudbrain.social/xrpc/social.cloudbrain.getSource?worker=brain&part=reference));
- if your AI uses the tool `report_problem`, the text it sends, your DID, the time and the app's User-Agent become an issue in CloudBrain's tracker, which its maintainers read.

What your AI agent does with what it receives is under that agent's own terms (for example Anthropic's, if you use Claude).

## What is not done

The data is not sold, not used for advertising, not used to decide credit, and not given to anyone other than the AI agent you connect. It is used only to do what your AI asks in the tabs you allowed.

## Questions and deletion

Open an issue at https://github.com/tomlarkworthy/lopecode-dev/issues. To remove your account's rows from CloudBrain, ask there, or use the tool `report_problem` of your CloudBrain connection.
