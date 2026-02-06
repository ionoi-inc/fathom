from eth_account import Account
import sys

# The key found in logs (and wallet.key)
key = "0xaeb66309a6f331551af9adce2ddc77bdbc6875c05998162e63b5929f8f537660"

try:
    print(f"Testing key: {key}")
    acct = Account.from_key(key)
    print(f"Generated Address: {acct.address}")
    
    target_address = "0x9a5a6185b742cd3c7c07899edb45d90ddd008aea"
    if acct.address.lower() == target_address.lower():
        print("MATCH! This is the correct key.")
    else:
        print("MISMATCH! This key does not belong to the target address.")
        
except Exception as e:
    print(f"Error validating key: {e}")
