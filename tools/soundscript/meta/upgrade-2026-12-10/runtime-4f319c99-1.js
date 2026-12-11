      case "forgetListener": listenerObjects.cells?.delete(e.lid); return void listenerObjects.delete(e.lid);
      // a member's idle record holds its instance's closures: it goes with the handle
      case "forgetHandle": handleObjects.delete(e.hid); return void idleOf.delete(e.hid);
